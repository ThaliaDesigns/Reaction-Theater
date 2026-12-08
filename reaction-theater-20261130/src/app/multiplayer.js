/* Two-player chemistry challenge. Scores and deadlines are owned by the server. */
(function (G) {
  'use strict';
  if (G.ReactionDuel) return;
  const TOKEN_KEY = 'reaction-duel-session-v1', NAME_KEY = 'reaction-duel-name-v1';
  const state = { room:null, me:null, sessionId:'', connected:false, welcomed:false,
    mode:false, pending:false, entryBusy:false, wanted:false, retry:0,
    clockServer:Date.now(), clockLocal:0, roundId:null, phase:null, initialized:false, takenOver:false };
  let socket=null, retryTimer=null, clockTimer=null, els={};
  function stored(key) { try { return sessionStorage.getItem(key)||''; } catch (_) { return ''; } }
  function store(key,value) { try { if(value) sessionStorage.setItem(key,value); else sessionStorage.removeItem(key); } catch (_) {} }
  function make(tag,cls,text) { const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=String(text);return el; }
  function now() { return state.clockServer+(performance.now()-state.clockLocal); }
  function me() { return state.room?.players?.find(p=>p.id===state.me)||null; }
  function notify(message,kind) {
    if(!els.notice)return;
    els.notice.textContent=message||'';els.notice.className='duel-notice'+(kind?' '+kind:'');
  }
  function connection(label,kind) { if(!els.connection)return;els.connection.textContent=label;els.connection.className='duel-connection '+(kind||''); }
  function send(message) {
    if(!socket||socket.readyState!==WebSocket.OPEN||!state.welcomed)return false;
    socket.send(JSON.stringify(message));return true;
  }
  function showServiceHelp(show) { if(els.help)els.help.hidden=!show; }
  function setMode(duel,connectNow=true) {
    if(!duel&&state.room) { notify('先退出当前房间，即可返回自由实验。');return; }
    state.mode=duel;els.panel.hidden=!duel;document.body.classList.toggle('duel-open',duel);
    els.duelTab.classList.toggle('active',duel);els.freeTab.classList.toggle('active',!duel);
    els.duelTab.setAttribute('aria-pressed',String(duel));els.freeTab.setAttribute('aria-pressed',String(!duel));
    if(duel&&connectNow)ensureConnection();
    else if(!state.room) { state.wanted=false;clearTimeout(retryTimer);retryTimer=null;if(socket)socket.close(1000,'free-experiment'); }
    updateAction();
  }
  function ensureConnection() {
    if(!state.initialized)return;
    if(state.takenOver) {
      state.takenOver=false;els.reconnect.hidden=true;
      notify('正在以新玩家重新连接…');
    }
    if(location.protocol!=='http:'&&location.protocol!=='https:') {
      connection('需启动联机服务','offline');showServiceHelp(true);updateEntry();return;
    }
    state.wanted=true;
    if(socket&&(socket.readyState===WebSocket.OPEN||socket.readyState===WebSocket.CONNECTING))return;
    clearTimeout(retryTimer);retryTimer=null;connect();
  }
  function connect() {
    if(!state.wanted)return;
    connection(state.retry?'正在重新连接…':'正在连接…','connecting');
    state.connected=false;state.welcomed=false;updateEntry();updateAction();
    const url=new URL('/ws',location.href);url.protocol=location.protocol==='https:'?'wss:':'ws:';
    let ws;
    try { ws=new WebSocket(url.href); } catch (_) { disconnected();return; }
    socket=ws;
    ws.addEventListener('open',()=>{
      if(ws!==socket)return;
      ws.send(JSON.stringify({type:'hello',sessionId:state.sessionId||undefined}));
    });
    ws.addEventListener('message',event=>{
      if(ws!==socket)return;
      let message;try{message=JSON.parse(event.data);}catch(_){return;}
      if(!message||typeof message.type!=='string')return;
      if(message.type==='welcome') {
        state.sessionId=message.sessionId;state.me=message.playerId;store(TOKEN_KEY,state.sessionId);
        state.connected=true;state.welcomed=true;state.retry=0;state.entryBusy=false;
        connection('联机服务已连接','online');showServiceHelp(false);updateEntry();updateAction();
        if(!state.room)notify('已连接，可以创建房间或输入房间码加入。');
      } else if(message.type==='state') {
        if(Number.isFinite(message.serverNow)) { state.clockServer=message.serverNow;state.clockLocal=performance.now(); }
        if(message.me)state.me=message.me;
        acceptRoom(message.room||null);
      } else if(message.type==='answer') {
        if(message.roundId&&message.roundId!==state.room?.roundId)return;
        state.pending=false;notify(message.message||(message.ok?'回答正确！':'还没有命中目标，再试一次。'),message.ok?'success':'error');updateAction();
      } else if(message.type==='error') {
        state.pending=false;state.entryBusy=false;
        notify(message.message||'这次操作没有完成，请重试。','error');updateEntry();updateAction();
      }
    });
    ws.addEventListener('error',()=>{});
    ws.addEventListener('close',event=>{
      if(ws!==socket)return;socket=null;
      if(event.code===4001) { sessionTakenOver();return; }
      disconnected();
    });
  }
  function sessionTakenOver() {
    // A resumed socket now owns this player. The old page must not reconnect
    // with the same token or send leave, which would disrupt that new page.
    state.wanted=false;clearTimeout(retryTimer);retryTimer=null;
    state.retry=0;state.connected=false;state.welcomed=false;
    state.pending=false;state.entryBusy=false;state.sessionId='';state.me=null;
    store(TOKEN_KEY,'');acceptRoom(null);state.takenOver=true;
    setMode(true,false);showServiceHelp(false);els.reconnect.hidden=false;
    connection('玩家已在另一页上线','offline');
    notify('这个玩家已在另一个页面上线，本页已断开；可重新连接后作为新玩家加入。','error');
  }
  function disconnected() {
    state.connected=false;state.welcomed=false;state.pending=false;state.entryBusy=false;
    updateEntry();updateAction();
    if(!state.wanted) { connection('尚未连接','offline');return; }
    state.retry++;
    connection('连接中断，正在重连…','offline');
    if(state.room)notify('连接暂时中断，正在尝试恢复当前房间。比赛计时以服务器为准。','error');
    else if(state.retry>=2) { showServiceHelp(true);notify('暂时连不上挑战服务。请确认服务已启动，或先使用自由实验。','error'); }
    clearTimeout(retryTimer);
    retryTimer=setTimeout(()=>{retryTimer=null;connect();},Math.min(8000,500*Math.pow(2,Math.min(state.retry-1,4))));
  }
  function updateEntry() {
    if(!els.create)return;
    const available=state.connected&&state.welcomed&&!state.entryBusy;
    els.create.disabled=!available;els.join.disabled=!available;
    els.create.textContent=state.entryBusy?'正在进入…':'创建房间';
  }
  function enter(kind) {
    if(!state.connected||!state.welcomed) { ensureConnection();notify('请等联机服务连接完成后再试。');return; }
    const nickname=els.nickname.value.trim();
    if(!nickname) { notify('先给自己起一个昵称。','error');els.nickname.focus();return; }
    const code=els.code.value.trim().toUpperCase();
    if(kind==='join'&&!/^[A-Z0-9]{6}$/.test(code)) { notify('请输入完整的 6 位房间码。','error');els.code.focus();return; }
    store(NAME_KEY,nickname);state.entryBusy=true;updateEntry();notify(kind==='create'?'正在创建房间…':'正在加入房间…');
    if(!send({type:kind,nickname,code:kind==='join'?code:undefined})) { state.entryBusy=false;updateEntry();notify('连接尚未准备好，请稍后重试。','error'); }
  }
  function acceptRoom(room) {
    const oldRoom=state.room,oldPhase=state.phase;
    state.room=room;state.entryBusy=false;
    if(room) {
      if(!state.mode)setMode(true);
      const newRound=room.roundId&&room.roundId!==state.roundId;
      if(newRound) {
        state.roundId=room.roundId;state.pending=false;
        G.ReactionLab?.resetForChallenge();
        notify('在实验台选择反应物与条件，再点击「提交本轮反应」。');
      }
      if(room.status==='lobby') {
        state.roundId=null;state.pending=false;
        if(!oldRoom||oldPhase!=='lobby')notify('分享房间码。两位玩家都准备后，比赛会自动开始。');
      } else if(room.status==='countdown'&&oldPhase!=='countdown')notify('双方已准备，倒计时结束后开始作答。');
      else if(room.status==='round-result'&&oldPhase!=='round-result') { state.pending=false;notify('本轮结束，可以查看参考反应，下一轮将自动开始。'); }
      else if(room.status==='finished'&&oldPhase!=='finished') { state.pending=false;notify(room.finishReason==='opponent_left'?'对手已离开，本场比赛结束。':'五轮挑战已结束，比分和每轮成绩已汇总。'); }
    } else {
      state.roundId=null;state.pending=false;
      if(oldRoom)notify('已退出房间，可以重新建房或返回自由实验。');
    }
    state.phase=room?.status||null;renderRoom();updateEntry();updateAction();tickClock();
  }
  function playerCard(player,self) {
    const card=make('div','duel-player'+(self?' is-self':''));
    if(!player) { card.classList.add('is-empty');card.append(make('div','duel-avatar','＋'),make('div','duel-player-name','等待另一位探索者'),make('div','duel-player-state','分享房间码，邀请对手'));return card; }
    const name=String(player.nickname||'探索者');
    const avatar=make('div','duel-avatar',Array.from(name)[0]||'·');
    const identity=make('div','duel-player-identity');identity.append(make('div','duel-player-name',name),make('span','duel-player-role',self?'我方':'对手'));
    const score=make('strong','duel-player-score',Number(player.score)||0);score.setAttribute('aria-label',(self?'我方':'对手')+'得分');
    let label;
    if(!player.connected)label='暂时离线';
    else if(state.room.status==='lobby')label=player.ready?'已准备':'未准备';
    else if(state.room.status==='finished')label=player.rematchReady?'已准备再赛':'比赛结束';
    else label=player.answered?'本轮已完成':player.attempts?'正在尝试':'等待作答';
    const status=make('span','duel-player-state'+(player.answered||player.ready?' is-ready':''),label);
    card.append(avatar,identity,score,status);return card;
  }
  function renderSummary(room) {
    els.summary.replaceChildren();els.summary.hidden=room.status!=='finished';
    if(els.summary.hidden)return;
    const table=make('table','duel-history-table');
    const head=make('thead'),hr=make('tr');['轮次','题目','我方','对手'].forEach(text=>hr.append(make('th','',text)));head.append(hr);
    const body=make('tbody');
    (room.roundResults||[]).forEach((round,index)=>{
      const row=make('tr');row.append(make('td','',String((round.roundIndex??index)+1)),make('td','',round.questionTitle||'化学挑战'));
      const mine=round.players?.find(p=>p.playerId===state.me),other=round.players?.find(p=>p.playerId!==state.me);
      row.append(make('td',mine?.correct?'is-correct':'',String(mine?.earned||0)),make('td',other?.correct?'is-correct':'',String(other?.earned||0)));body.append(row);
    });
    table.append(head,body);els.summary.append(table);
  }
  function renderRoom() {
    const room=state.room, mine=me();
    els.home.hidden=!!room;els.room.hidden=!room;
    els.freeTab.disabled=!!room;
    els.freeTab.title=room?'退出房间后可返回自由实验':'';
    if(!room)return;
    els.roomCode.textContent=room.code||'';els.players.replaceChildren(playerCard(mine,true),playerCard(room.players?.find(p=>p.id!==state.me),false));
    els.question.dataset.questionId=room.question?.id||'';
    els.round.textContent=room.status==='lobby'?'五轮同题挑战':'第 '+Math.min((room.roundIndex||0)+1,room.totalRounds||5)+' / '+(room.totalRounds||5)+' 轮';
    els.tag.textContent=room.question?.tag||'CHEMISTRY DUEL';
    const phase=room.status;
    let title=room.question?.title||'等待搭档，一起开始挑战';
    let prompt=room.question?.prompt||'两位玩家选择准备后，将收到相同的题目。';
    if(phase==='countdown') { title='比赛即将开始';prompt='双方准备完毕。请在倒计时结束后选择物质与条件。'; }
    if(phase==='finished') {
      title=room.winnerId===state.me?'挑战获胜！':room.winnerId?'本次挑战结束':'势均力敌，平局！';
      prompt=room.finishReason==='opponent_left'?'对手已离开，服务器已结算本场比赛。':'每一次尝试，都是理解化学的新一步。查看成绩，准备下一场挑战。';
    }
    els.title.textContent=title;els.prompt.textContent=prompt;
    els.ready.hidden=phase!=='lobby';els.ready.textContent=mine?.ready?'取消准备':'准备开始';els.ready.classList.toggle('is-ready',!!mine?.ready);els.ready.disabled=!state.connected;
    els.rematch.hidden=phase!=='finished';els.rematch.textContent=mine?.rematchReady?'已准备，等待对手':'准备再赛一局';
    els.rematch.disabled=!state.connected||!!mine?.rematchReady||!(room.players?.length===2&&room.players.every(p=>p.connected));
    els.reference.hidden=!room.solution||!['round-result','finished'].includes(phase);
    els.solution.hidden=els.reference.hidden;
    els.solution.textContent=room.solution?.equationText||'';
    els.phase.textContent=phase==='lobby'?'等待双方准备':phase==='countdown'?'准备出发':phase==='playing'?'选择物质与条件':phase==='round-result'?'本轮已结束':'比赛已结束';
    els.panel.dataset.phase=phase;
    renderSummary(room);
  }
  function tickClock() {
    if(!state.initialized)return;
    const room=state.room;
    if(!room) { els.clock.hidden=true;return; }
    const deadline=room.status==='countdown'?room.startsAt:room.status==='playing'?room.endsAt:room.status==='round-result'?room.nextRoundAt:null;
    els.clock.hidden=!Number.isFinite(deadline);
    if(Number.isFinite(deadline)) {
      const seconds=Math.max(0,Math.ceil((deadline-now())/1000));
      els.clockNumber.textContent=String(seconds).padStart(2,'0');
      els.clockLabel.textContent=room.status==='countdown'?'即将开始':room.status==='playing'?'本轮剩余':'下一轮';
      els.clock.classList.toggle('is-urgent',room.status==='playing'&&seconds<=10);
    }
    updateAction();
  }
  function updateAction() {
    const button=document.getElementById('reactBtn');if(!button)return;
    const label=button.querySelector('span');const room=state.room,mine=me();
    if(!room) { if(label)label.textContent='开始反应';button.disabled=false;return; }
    let text='提交本轮反应',disabled=false;
    if(!state.connected) { text='等待重新连接';disabled=true; }
    else if(room.status==='lobby') { text='等待双方准备';disabled=true; }
    else if(room.status==='countdown') { text='比赛即将开始';disabled=true; }
    else if(room.status==='round-result') { text='本轮已结束';disabled=true; }
    else if(room.status==='finished') { text='比赛已结束';disabled=true; }
    else if(mine?.answered) { text='本轮已完成';disabled=true; }
    else if(state.pending) { text='正在提交…';disabled=true; }
    else if(now()>=room.endsAt) { text='等待本轮结算';disabled=true; }
    if(label)label.textContent=text;button.disabled=disabled;
  }
  function leave() {
    if(!state.room)return;
    if(send({type:'leave'})) { notify('正在退出房间…');return; }
    store(TOKEN_KEY,'');state.sessionId='';acceptRoom(null);
    if(socket)socket.close();notify('已离开房间。');
  }
  function init() {
    if(state.initialized)return;
    const app=document.getElementById('app'),layout=app?.querySelector('.layout'),header=app?.querySelector('.topbar-right');
    if(!app||!layout||!header)return;
    const nav=make('nav','duel-mode-switch');nav.setAttribute('aria-label','实验模式');
    const free=make('button','active','自由实验'),duel=make('button','','双人挑战');free.type=duel.type='button';free.id='duel-free-tab';duel.id='duel-tab';
    free.setAttribute('aria-pressed','true');duel.setAttribute('aria-pressed','false');nav.append(free,duel);header.prepend(nav);
    const panel=make('section','duel-panel');panel.id='duel-panel';panel.hidden=true;panel.setAttribute('aria-label','双人化学挑战');
    panel.innerHTML=`
      <div class="duel-header"><div><span class="duel-kicker">TWO MINDS · ONE CHALLENGE</span><h2>双人化学挑战 <small>同题竞速，一起探索。</small></h2></div><div class="duel-connection-actions"><span id="duel-connection" class="duel-connection" aria-live="polite">尚未连接</span><button id="duel-reconnect" class="duel-reconnect" type="button" hidden>作为新玩家重新连接</button></div></div>
      <div id="duel-home" class="duel-home">
        <div class="duel-intro"><strong>用一场对决，检验你的化学直觉。</strong><p>五轮同题，每轮 60 秒。选择正确的反应物与条件，越快完成，奖励越高。答错可以重试，本题奖励会减少。</p></div>
        <form id="duel-entry-form" class="duel-entry-form"><label for="duel-nickname">你的昵称</label><input id="duel-nickname" maxlength="16" autocomplete="off" placeholder="给自己起一个名字"><div class="duel-entry-actions"><button id="duel-create" type="button" class="duel-primary">创建房间</button><span>或</span><input id="duel-room-input" maxlength="6" autocomplete="off" spellcheck="false" placeholder="6 位房间码" aria-label="房间码"><button id="duel-join" type="button" class="duel-secondary">加入房间</button></div></form>
      </div>
      <div id="duel-service-help" class="duel-service-help" hidden><strong>双人挑战需要启动联机服务</strong><span>在项目目录运行 <code>npm install</code>、<code>npm start</code>，再打开终端显示的地址。自由实验可以继续使用。</span><button id="duel-retry" type="button">重新连接</button></div>
      <div id="duel-room" hidden>
        <div class="duel-room-top"><div class="duel-code-wrap"><span>房间码</span><button id="duel-room-code" type="button" title="点击复制房间码"></button><button id="duel-invite" type="button" class="duel-link">复制邀请链接</button></div><button id="duel-leave" type="button" class="duel-leave">退出房间</button></div>
        <div class="duel-match-grid"><div id="duel-question" class="duel-question"><div class="duel-question-meta"><span id="duel-round"></span><span id="duel-tag"></span></div><h3 id="duel-question-title"></h3><p id="duel-question-prompt"></p><div class="duel-room-actions"><button id="duel-ready" type="button" class="duel-primary">准备开始</button><button id="duel-rematch" type="button" class="duel-primary" hidden>准备再赛一局</button><button id="duel-reference" type="button" class="duel-secondary" hidden>查看参考反应</button><span id="duel-phase"></span></div><p id="duel-solution" class="duel-solution" hidden></p></div><div class="duel-score-area"><div id="duel-players" class="duel-players"></div><div id="duel-clock" class="duel-clock" hidden aria-live="off"><span id="duel-clock-label"></span><strong id="duel-clock-number">60</strong><span>秒</span></div></div></div>
        <div id="duel-summary" class="duel-summary" hidden></div>
      </div>
      <p id="duel-notice" class="duel-notice" role="status" aria-live="polite">创建房间，或输入朋友分享的房间码。</p>`;
    app.insertBefore(panel,layout);
    const ids={connection:'duel-connection',reconnect:'duel-reconnect',home:'duel-home',room:'duel-room',help:'duel-service-help',notice:'duel-notice',nickname:'duel-nickname',code:'duel-room-input',create:'duel-create',join:'duel-join',roomCode:'duel-room-code',players:'duel-players',question:'duel-question',round:'duel-round',tag:'duel-tag',title:'duel-question-title',prompt:'duel-question-prompt',ready:'duel-ready',rematch:'duel-rematch',reference:'duel-reference',solution:'duel-solution',phase:'duel-phase',summary:'duel-summary',clock:'duel-clock',clockLabel:'duel-clock-label',clockNumber:'duel-clock-number'};
    els={panel,freeTab:free,duelTab:duel};Object.entries(ids).forEach(([key,id])=>{els[key]=document.getElementById(id);});
    state.initialized=true;state.clockLocal=performance.now();state.sessionId=stored(TOKEN_KEY);
    els.nickname.value=stored(NAME_KEY)||'';
    free.addEventListener('click',()=>setMode(false));duel.addEventListener('click',()=>setMode(true));
    els.reconnect.addEventListener('click',()=>ensureConnection());
    els.create.addEventListener('click',()=>enter('create'));els.join.addEventListener('click',()=>enter('join'));
    document.getElementById('duel-entry-form').addEventListener('submit',event=>{event.preventDefault();enter(els.code.value.trim()?'join':'create');});
    els.code.addEventListener('input',()=>{els.code.value=els.code.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6);});
    els.ready.addEventListener('click',()=>{if(!send({type:'ready',ready:!me()?.ready}))notify('连接尚未恢复，请稍候。','error');});
    els.rematch.addEventListener('click',()=>{if(!send({type:'rematch'}))notify('连接尚未恢复，请稍候。','error');});
    document.getElementById('duel-leave').addEventListener('click',leave);
    els.reference.addEventListener('click',()=>{const solution=state.room?.solution;if(solution)G.ReactionLab?.playReaction(solution.reactants,solution.conditions);});
    async function copy(text) {try{await navigator.clipboard.writeText(text);notify('已复制，可以分享给对手。','success');}catch(_){notify('暂时无法复制，请手动选择房间码。','error');}}
    els.roomCode.addEventListener('click',()=>{if(state.room)copy(state.room.code);});
    document.getElementById('duel-invite').addEventListener('click',()=>{if(!state.room)return;const url=new URL(location.href);url.search='';url.hash='';url.searchParams.set('duel',state.room.code);copy(url.href);});
    document.getElementById('duel-retry').addEventListener('click',()=>{state.wanted=true;clearTimeout(retryTimer);retryTimer=null;if(socket&&socket.readyState===WebSocket.CONNECTING)socket.close();else ensureConnection();});
    window.addEventListener('beforeunload',()=>{state.wanted=false;clearTimeout(retryTimer);if(socket)socket.close(1000,'page-unload');});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)tickClock();});
    clockTimer=setInterval(tickClock,200);updateEntry();
    const invite=new URLSearchParams(location.search).get('duel');
    if(invite) {els.code.value=invite.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6);setMode(true);}
    else if(state.sessionId) {state.wanted=true;ensureConnection();}
  }
  G.ReactionDuel={
    beforeExperiment() {
      if(!state.initialized||!state.room)return true;
      if(!state.connected) {notify('正在恢复连接，请稍候。','error');return false;}
      if(state.room.status!=='playing'||now()>=state.room.endsAt) {notify('本轮尚未开放作答，请留意上方比赛状态。');return false;}
      if(me()?.answered) {notify('本轮已经完成，等待对手或下一轮开始。','success');return false;}
      if(state.pending) {notify('答案正在提交，请稍候。');return false;}
      return true;
    },
    submitExperiment(selection) {
      if(!state.initialized||!state.room||state.room.status!=='playing'||me()?.answered||state.pending||!state.connected)return;
      state.pending=true;updateAction();
      if(!send({type:'submit',roundId:state.room.roundId,reactants:selection.reactants.slice(),conditions:selection.conditions.slice()})) {state.pending=false;updateAction();notify('连接尚未恢复，答案未提交。','error');}
    }
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})(typeof window!=='undefined'?window:globalThis);
