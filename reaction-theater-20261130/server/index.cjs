'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {randomUUID, randomInt} = require('node:crypto');
const {WebSocketServer, WebSocket} = require('ws');
const {loadChemistry} = require('./chem.cjs');
const {QUESTIONS} = require('./questions.cjs');

const ROOT = path.resolve(__dirname, '..');
const MIME = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.ico':'image/x-icon'};
const ACTIVE = new Set(['countdown','playing','round-result']);
function duration(value, fallback, min=0, max=3600000) {
  return Number.isFinite(value) ? Math.max(min, Math.min(max, Math.floor(value))) : fallback;
}
function sameSet(a,b) { return a.length===b.length && a.every(value=>b.includes(value)); }

function createServer(options={}) {
  const config = {
    roundMs:duration(options.roundMs,60000,1),
    countdownMs:duration(options.countdownMs,3000),
    intermissionMs:duration(options.intermissionMs,4000),
    disconnectGraceMs:duration(options.disconnectGraceMs,30000),
    totalRounds:duration(options.totalRounds,5,1,QUESTIONS.length),
    shuffle:options.shuffle!==false,
    roomTtlMs:duration(options.roomTtlMs,1800000,1000),
    heartbeatMs:duration(options.heartbeatMs,15000,100),
    maxRooms:duration(options.maxRooms,200,1,1000)
  };
  const chemistry=loadChemistry();
  const conditionIds=new Set(chemistry.CONDITIONS.map(item=>item.id));
  const solutions=new Map();
  for(const question of QUESTIONS) {
    const result=chemistry.react([...question.reactants],[...question.conditions]);
    if(!result.ok) throw new Error('Invalid challenge recipe: '+question.id);
    solutions.set(question.id,{reactants:[...question.reactants],conditions:[...question.conditions],equationText:result.equationText,note:result.note});
  }
  const rooms=new Map(),sessions=new Map();
  let closing=false;

  function writeJson(res,status,body) {
    res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    res.end(JSON.stringify(body));
  }
  const httpServer=http.createServer((req,res)=>{
    if(req.method!=='GET'&&req.method!=='HEAD') {res.writeHead(405,{'Allow':'GET, HEAD'});return res.end();}
    let pathname;
    try {pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);} catch {return writeJson(res,400,{error:'请求地址无效'});}
    if(pathname==='/api/health') return writeJson(res,200,{ok:true,multiplayer:true,version:'1.1.0'});
    if(pathname==='/favicon.ico') {res.writeHead(204);return res.end();}
    const publicFile=pathname==='/'||pathname==='/index.html'||pathname==='/styles.css'||pathname==='/multiplayer.css'||/^\/src\/[a-zA-Z0-9_/-]+\.js$/.test(pathname);
    if(!publicFile||pathname.includes('\\')||pathname.includes('\0')||pathname.split('/').some(part=>part.startsWith('.'))) return writeJson(res,404,{error:'未找到页面'});
    const file=path.resolve(ROOT,'.'+(pathname==='/'?'/index.html':pathname));
    if(!file.startsWith(ROOT+path.sep)) return writeJson(res,404,{error:'未找到页面'});
    fs.stat(file,(error,stat)=>{
      if(error||!stat.isFile()) return writeJson(res,404,{error:'未找到页面'});
      res.writeHead(200,{'Content-Type':MIME[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
      if(req.method==='HEAD')return res.end();
      const stream=fs.createReadStream(file);stream.on('error',()=>res.destroy());stream.pipe(res);
    });
  });
  const wss=new WebSocketServer({noServer:true,maxPayload:16384,perMessageDeflate:false});
  httpServer.on('upgrade',(req,socket,head)=>{
    let pathname;try {pathname=new URL(req.url,'http://127.0.0.1').pathname;}catch {socket.destroy();return;}
    if(closing||pathname!=='/ws'||wss.clients.size>=600) {socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');socket.destroy();return;}
    const origin=req.headers.origin;
    if(origin) {
      let permitted=false;
      try {const parsed=new URL(origin);permitted=['http:','https:'].includes(parsed.protocol)&&parsed.host===req.headers.host;}catch{}
      if(!permitted) {socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');socket.destroy();return;}
    }
    wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,req));
  });

  function send(ws,message) {
    if(ws&&ws.readyState===WebSocket.OPEN) ws.send(JSON.stringify(message));
  }
  function error(ws,code,message) {send(ws,{type:'error',code,message});}
  function roomFor(session) {return session&&session.roomCode?rooms.get(session.roomCode):null;}
  function playerFor(room,session) {return room?.players.find(player=>player.id===session.id&&!player.left);}
  function publicRoom(room) {
    if(!room)return null;
    const reveal=room.status==='round-result'||room.status==='finished';
    return {
      code:room.code,status:room.status,roundIndex:room.roundIndex,totalRounds:config.totalRounds,
      roundId:room.roundId,question:room.question?{id:room.question.id,title:room.question.title,prompt:room.question.prompt,tag:room.question.tag}:null,
      startsAt:room.startsAt,endsAt:room.endsAt,nextRoundAt:room.nextRoundAt,
      players:room.players.map(player=>({id:player.id,nickname:player.nickname,connected:player.connected,ready:player.ready,score:player.score,answered:player.answered,attempts:player.attempts,rematchReady:player.rematchReady})),
      roundResults:room.roundResults,winnerId:room.winnerId,finishReason:room.finishReason,
      solution:reveal&&room.question?solutions.get(room.question.id):null
    };
  }
  function state(session) {send(session.socket,{type:'state',serverNow:Date.now(),me:session.id,room:publicRoom(roomFor(session))});}
  function broadcast(room) {
    room.lastActivity=Date.now();
    for(const player of room.players) {
      const session=sessions.get(player.sessionId);
      if(session?.roomCode===room.code) state(session);
    }
  }
  function clearPhase(room) {if(room.timer){clearTimeout(room.timer);room.timer=null;}}
  function schedule(room,callback,delay) {
    clearPhase(room);room.timer=setTimeout(()=>{room.timer=null;if(!closing&&rooms.get(room.code)===room)callback();},Math.max(0,delay));room.timer.unref();
  }
  function deleteRoom(room) {
    clearPhase(room);rooms.delete(room.code);
    for(const player of room.players) {
      const session=sessions.get(player.sessionId);
      if(session?.roomCode===room.code) {session.roomCode=null;state(session);}
    }
  }
  function finishMatch(room,reason='score',winnerId=null) {
    clearPhase(room);
    room.status='finished';room.startsAt=null;room.endsAt=null;room.nextRoundAt=null;room.finishReason=reason;
    if(reason==='score') {
      const [a,b]=room.players;room.winnerId=a&&b&&a.score!==b.score?(a.score>b.score?a.id:b.id):null;
    } else room.winnerId=winnerId;
    room.players.forEach(player=>{player.ready=false;player.rematchReady=false;});
    broadcast(room);
  }
  function cancelCountdown(room) {
    clearPhase(room);room.status='lobby';room.startsAt=null;room.endsAt=null;room.nextRoundAt=null;
  }
  function finishRound(room,roundId) {
    if(room.status!=='playing'||room.roundId!==roundId)return;
    clearPhase(room);
    room.roundResults.push({roundIndex:room.roundIndex,questionTitle:room.question.title,players:room.players.map(player=>({playerId:player.id,correct:player.answered,earned:player.roundEarned,attempts:player.attempts,elapsedMs:player.roundElapsedMs??config.roundMs}))});
    room.status='round-result';room.nextRoundAt=Date.now()+config.intermissionMs;
    broadcast(room);
    schedule(room,()=>{
      if(room.status!=='round-result')return;
      if(room.roundIndex+1>=config.totalRounds)finishMatch(room);
      else beginRound(room,room.roundIndex+1);
    },config.intermissionMs);
  }
  function beginRound(room,index) {
    room.status='playing';room.roundIndex=index;room.roundId=randomUUID();room.question=room.order[index];
    room.startsAt=Date.now();room.endsAt=room.startsAt+config.roundMs;room.nextRoundAt=null;
    room.players.forEach(player=>{player.answered=false;player.attempts=0;player.roundEarned=0;player.roundElapsedMs=null;});
    broadcast(room);
    const id=room.roundId;schedule(room,()=>finishRound(room,id),config.roundMs);
  }
  function startCountdown(room) {
    if(room.players.length!==2||room.players.some(player=>!player.connected||player.left))return;
    room.order=QUESTIONS.slice();
    if(config.shuffle) for(let i=room.order.length-1;i>0;i--){const j=randomInt(i+1);[room.order[i],room.order[j]]=[room.order[j],room.order[i]];}
    room.order=room.order.slice(0,config.totalRounds);
    room.status='countdown';room.roundIndex=-1;room.roundId=null;room.question=null;room.roundResults=[];room.winnerId=null;room.finishReason=null;
    room.startsAt=Date.now()+config.countdownMs;room.endsAt=null;room.nextRoundAt=null;
    room.players.forEach(player=>{player.score=0;player.answered=false;player.attempts=0;player.roundEarned=0;player.roundElapsedMs=null;player.rematchReady=false;});
    broadcast(room);
    schedule(room,()=>{if(room.status==='countdown')beginRound(room,0);},config.countdownMs);
  }
  function leaveSession(session) {
    const room=roomFor(session);session.roomCode=null;
    if(session.disconnectTimer){clearTimeout(session.disconnectTimer);session.disconnectTimer=null;}
    if(!room){state(session);return;}
    const player=room.players.find(item=>item.id===session.id);
    if(player) {player.left=true;player.connected=false;player.ready=false;player.rematchReady=false;}
    const remaining=room.players.filter(item=>!item.left);
    if(!remaining.length)deleteRoom(room);
    else if(ACTIVE.has(room.status))finishMatch(room,'opponent_left',remaining[0].id);
    else if(room.status==='lobby') {room.players=remaining;broadcast(room);}
    else broadcast(room);
    state(session);
  }
  function nickname(value) {
    if(typeof value!=='string')return null;
    const clean=value.trim().replace(/[\u0000-\u001f\u007f]/g,'');
    return clean&&[...clean].length<=16?clean:null;
  }
  function newPlayer(session,name) {
    session.nickname=name;
    return {id:session.id,sessionId:session.token,nickname:name,connected:true,ready:false,score:0,answered:false,attempts:0,roundEarned:0,roundElapsedMs:null,rematchReady:false,left:false};
  }
  function code() {
    const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let result;
    do {result=Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join('');} while(rooms.has(result));
    return result;
  }
  function validateAnswer(message) {
    if(!Array.isArray(message.reactants)||message.reactants.length<1||message.reactants.length>2||message.reactants.some(id=>typeof id!=='string'||id.length>40||!chemistry.getSpecies(id))||new Set(message.reactants).size!==message.reactants.length)return null;
    if(!Array.isArray(message.conditions)||message.conditions.length>conditionIds.size||message.conditions.some(id=>typeof id!=='string'||!conditionIds.has(id))||new Set(message.conditions).size!==message.conditions.length)return null;
    return {reactants:message.reactants.slice(),conditions:[...new Set(['room',...message.conditions])]};
  }
  function submit(session,message,receivedAt) {
    const room=roomFor(session),player=playerFor(room,session);
    if(!room||!player)return error(session.socket,'not_in_room','请先加入一个房间。');
    if(room.status!=='playing')return error(session.socket,'round_closed','当前回合尚未开始或已经结束。');
    if(typeof message.roundId!=='string'||message.roundId!==room.roundId)return error(session.socket,'stale_round','题目已更新，请按当前题目重新提交。');
    if(receivedAt>=room.endsAt){finishRound(room,room.roundId);return error(session.socket,'round_expired','本轮时间已到。');}
    if(player.answered)return error(session.socket,'already_answered','你已经完成本轮，等待对手或下一题。');
    const answer=validateAnswer(message);
    if(!answer)return error(session.socket,'invalid_answer','请选择物质库中的一种或两种物质，并使用有效反应条件。');
    player.attempts++;
    const result=chemistry.react(answer.reactants,answer.conditions);
    const expected=room.question;
    const correct=!!result.ok&&sameSet(answer.reactants,expected.reactants)&&sameSet(answer.conditions.filter(id=>id!=='room'),expected.conditions.filter(id=>id!=='room'));
    if(!correct) {
      const reason=!result.ok?result.reason:!sameSet(answer.reactants,expected.reactants)?'反应可以发生，但没有完成本题指定的物质组合，请根据题意调整。':'请根据题意设置必要条件，并关闭本题不需要的额外条件。';
      send(session.socket,{type:'answer',ok:false,message:reason+' 你可以继续尝试，本题正确奖励将减少 10 分。',earned:0,roundId:room.roundId});broadcast(room);return;
    }
    const elapsedMs=Math.max(0,receivedAt-room.startsAt);
    const earned=Math.max(30,100+Math.ceil(50*(room.endsAt-receivedAt)/config.roundMs)-10*(player.attempts-1));
    player.answered=true;player.roundEarned=earned;player.roundElapsedMs=elapsedMs;player.score+=earned;
    send(session.socket,{type:'answer',ok:true,message:'回答正确！本轮获得 '+earned+' 分。',earned,roundId:room.roundId});
    broadcast(room);
    if(room.players.every(item=>item.answered))finishRound(room,room.roundId);
  }

  function handle(ws,message) {
    if(message.type==='hello') {
      if(ws.session)return error(ws,'already_connected','连接已经就绪。');
      if(sessions.size>=800&&!sessions.has(message.sessionId))return error(ws,'server_busy','当前使用人数较多，请稍后再试。');
      let session=typeof message.sessionId==='string'?sessions.get(message.sessionId):null;
      if(!session) {const token=randomUUID();session={token,id:randomUUID(),nickname:'探索者',roomCode:null,socket:null,disconnectTimer:null,lastSeen:Date.now()};sessions.set(token,session);}
      if(session.disconnectTimer){clearTimeout(session.disconnectTimer);session.disconnectTimer=null;}
      if(session.socket&&session.socket!==ws&&session.socket.readyState===WebSocket.OPEN)session.socket.close(4001,'Session resumed elsewhere');
      session.socket=ws;session.lastSeen=Date.now();ws.session=session;clearTimeout(ws.helloTimer);
      const room=roomFor(session),player=playerFor(room,session);
      if(player)player.connected=true;
      send(ws,{type:'welcome',sessionId:session.token,playerId:session.id});
      if(room)broadcast(room);else state(session);
      return;
    }
    const session=ws.session;
    if(!session)return error(ws,'hello_required','连接尚未就绪，请重新连接。');
    session.lastSeen=Date.now();
    switch(message.type) {
      case 'create': {
        if(roomFor(session))return error(ws,'already_in_room','你已经在房间中，请先退出当前房间。');
        const name=nickname(message.nickname);if(!name)return error(ws,'invalid_nickname','请输入 1 至 16 个字符的昵称。');
        if(rooms.size>=config.maxRooms)return error(ws,'server_busy','房间暂时已满，请稍后再试。');
        const room={code:code(),status:'lobby',roundIndex:-1,roundId:null,question:null,startsAt:null,endsAt:null,nextRoundAt:null,players:[newPlayer(session,name)],roundResults:[],winnerId:null,finishReason:null,order:[],timer:null,lastActivity:Date.now()};
        rooms.set(room.code,room);session.roomCode=room.code;broadcast(room);break;
      }
      case 'join': {
        if(roomFor(session))return error(ws,'already_in_room','你已经在房间中，请先退出当前房间。');
        const name=nickname(message.nickname);if(!name)return error(ws,'invalid_nickname','请输入 1 至 16 个字符的昵称。');
        const key=typeof message.code==='string'?message.code.trim().toUpperCase():'';
        if(!/^[A-Z2-9]{6}$/.test(key))return error(ws,'invalid_code','请输入六位房间码。');
        const room=rooms.get(key);if(!room)return error(ws,'room_not_found','没有找到这个房间，请检查房间码。');
        if(room.players.length>=2)return error(ws,'room_full','这个房间已有两位玩家。');
        if(room.status!=='lobby')return error(ws,'game_started','这个房间已经开始比赛。');
        room.players.push(newPlayer(session,name));session.roomCode=room.code;broadcast(room);break;
      }
      case 'ready': {
        const room=roomFor(session),player=playerFor(room,session);
        if(!room||!player)return error(ws,'not_in_room','请先加入一个房间。');
        if(typeof message.ready!=='boolean')return error(ws,'invalid_ready','准备状态无效。');
        if(room.status!=='lobby'&&room.status!=='countdown')return error(ws,'match_started','比赛已经开始。');
        player.ready=message.ready;
        if(room.status==='countdown'&&!message.ready)cancelCountdown(room);
        if(room.status==='lobby'&&room.players.length===2&&room.players.every(item=>item.ready&&item.connected))startCountdown(room);
        else broadcast(room);
        break;
      }
      case 'submit':submit(session,message,Date.now());break;
      case 'leave':leaveSession(session);break;
      case 'rematch': {
        const room=roomFor(session),player=playerFor(room,session);
        if(!room||!player)return error(ws,'not_in_room','请先加入一个房间。');
        if(room.status!=='finished')return error(ws,'match_not_finished','请先完成当前比赛。');
        if(room.players.length!==2||room.players.some(item=>item.left))return error(ws,'opponent_left','对手已经离开，请退出后重新创建房间。');
        player.rematchReady=true;
        if(room.players.every(item=>item.rematchReady&&item.connected))startCountdown(room);else broadcast(room);
        break;
      }
      default:error(ws,'unknown_command','无法识别这个操作，请刷新后重试。');
    }
  }

  wss.on('connection',ws=>{
    ws.isAlive=true;ws.budgetStart=Date.now();ws.budget=0;
    ws.helloTimer=setTimeout(()=>{if(!ws.session)ws.close(1008,'Hello required');},10000);ws.helloTimer.unref();
    ws.on('pong',()=>{ws.isAlive=true;});
    ws.on('error',()=>{});
    ws.on('message',(data,isBinary)=>{
      if(closing)return;
      if(Date.now()-ws.budgetStart>10000){ws.budgetStart=Date.now();ws.budget=0;}
      if(++ws.budget>100){error(ws,'rate_limited','操作过于频繁，请稍后再试。');if(ws.budget>150)ws.close(1008,'Rate limit');return;}
      if(isBinary)return error(ws,'invalid_message','请使用文本消息。');
      let message;try{message=JSON.parse(data.toString('utf8'));}catch{return error(ws,'invalid_json','消息格式无效。');}
      if(!message||typeof message!=='object'||Array.isArray(message)||typeof message.type!=='string')return error(ws,'invalid_message','消息格式无效。');
      try{handle(ws,message);}catch(err){console.error('Duel command failed:',err.message);error(ws,'internal_error','操作暂时未完成，请重试。');}
    });
    ws.on('close',()=>{
      clearTimeout(ws.helloTimer);
      const session=ws.session;if(!session||session.socket!==ws)return;
      session.socket=null;session.lastSeen=Date.now();
      if(closing)return;
      const room=roomFor(session),player=playerFor(room,session);
      if(player){player.connected=false;player.ready=false;if(room.status==='countdown')cancelCountdown(room);broadcast(room);}
      session.disconnectTimer=setTimeout(()=>{session.disconnectTimer=null;if(!session.socket)leaveSession(session);},config.disconnectGraceMs);session.disconnectTimer.unref();
    });
  });
  const heartbeat=setInterval(()=>{
    for(const ws of wss.clients){if(!ws.isAlive){ws.terminate();continue;}ws.isAlive=false;ws.ping(()=>{});}
    const now=Date.now();
    for(const room of rooms.values())if(now-room.lastActivity>config.roomTtlMs)deleteRoom(room);
    for(const [token,session]of sessions)if(!session.socket&&!session.roomCode&&now-session.lastSeen>600000){if(session.disconnectTimer)clearTimeout(session.disconnectTimer);sessions.delete(token);}
  },config.heartbeatMs);heartbeat.unref();

  return {
    httpServer,wss,
    listen(port=4182,host='127.0.0.1') {
      return new Promise((resolve,reject)=>{
        const onError=err=>{httpServer.off('listening',onListen);reject(err);};
        const onListen=()=>{httpServer.off('error',onError);resolve(httpServer.address());};
        httpServer.once('error',onError);httpServer.once('listening',onListen);httpServer.listen(port,host);
      });
    },
    async close() {
      if(closing)return;closing=true;clearInterval(heartbeat);
      for(const room of rooms.values())clearPhase(room);
      for(const session of sessions.values())if(session.disconnectTimer)clearTimeout(session.disconnectTimer);
      for(const ws of wss.clients){clearTimeout(ws.helloTimer);ws.terminate();}
      await Promise.all([
        new Promise(resolve=>wss.close(()=>resolve())),
        new Promise(resolve=>{if(!httpServer.listening)return resolve();httpServer.close(()=>resolve());httpServer.closeAllConnections?.();})
      ]);
    }
  };
}

module.exports={createServer};
if(require.main===module) {
  const envNumber=name=>process.env[name]===undefined?undefined:Number(process.env[name]);
  const app=createServer({roundMs:envNumber('DUEL_ROUND_MS'),countdownMs:envNumber('DUEL_COUNTDOWN_MS'),intermissionMs:envNumber('DUEL_INTERMISSION_MS'),disconnectGraceMs:envNumber('DUEL_DISCONNECT_GRACE_MS'),shuffle:process.env.DUEL_SHUFFLE!=='0'});
  app.listen(Number(process.env.PORT)||4182,process.env.HOST||'127.0.0.1').then(address=>console.log('Reaction Theater: http://'+(address.address==='::'?'localhost':address.address)+':'+address.port)).catch(err=>{console.error('Unable to start Reaction Theater:',err.message);process.exitCode=1;app.close();});
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>app.close().then(()=>{process.exitCode=0;}));
}
