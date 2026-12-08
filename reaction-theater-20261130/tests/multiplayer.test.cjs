'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const WebSocket = require('ws');
const {createServer} = require('../server/index.cjs');
const {QUESTIONS} = require('../server/questions.cjs');

function bounded(promise, message, timeout = 2500) {
  let timer;
  return Promise.race([promise, new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), timeout);
  })]).finally(() => clearTimeout(timer));
}

class Client {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.messages = [];
    this.waiters = new Set();
    this.sequence = 0;
    this.ws.on('message', raw => {
      const message = JSON.parse(raw.toString());
      this.messages.push({sequence: ++this.sequence, message});
      if (message.type === 'welcome') {
        this.sessionId = message.sessionId;
        this.playerId = message.playerId;
      }
      if (message.type === 'state') this.state = message;
      for (const waiter of [...this.waiters]) {
        if (this.sequence > waiter.after && waiter.predicate(message)) {
          this.waiters.delete(waiter);
          clearTimeout(waiter.timer);
          waiter.resolve(message);
        }
      }
    });
    // Error messages are reported by bounded waits; retain a listener so an
    // intentionally disconnected test client cannot emit an unhandled error.
    this.ws.on('error', error => { this.lastError = error; });
  }
  get mark() { return this.sequence; }
  send(message) {
    assert.equal(this.ws.readyState, WebSocket.OPEN, 'client must be connected');
    this.ws.send(JSON.stringify(message));
  }
  wait(predicate, after = 0, timeout = 2500) {
    const existing = this.messages.find(entry => entry.sequence > after && predicate(entry.message));
    if (existing) return Promise.resolve(existing.message);
    return new Promise((resolve, reject) => {
      const waiter = {predicate, after, resolve};
      waiter.timer = setTimeout(() => {
        this.waiters.delete(waiter);
        const recent = this.messages.slice(-5).map(({message: m}) =>
          `${m.type}:${m.room?.status || m.code || ''}:${m.room?.roundIndex ?? ''}`).join(', ');
        reject(new Error(`WebSocket event deadline exceeded; recent events: ${recent}; ${this.lastError?.message || ''}`));
      }, timeout);
      this.waiters.add(waiter);
    });
  }
  room(predicate, after = 0, timeout = 2500) {
    return this.wait(m => m.type === 'state' && m.room && predicate(m.room, m), after, timeout);
  }
  destroy() {
    for (const waiter of this.waiters) clearTimeout(waiter.timer);
    this.waiters.clear();
    if (this.ws.readyState !== WebSocket.CLOSED) this.ws.terminate();
  }
}

async function fixture(t, options = {}) {
  const app = createServer({roundMs: 3000, countdownMs: 20, intermissionMs: 40,
    disconnectGraceMs: 180, shuffle: false, ...options});
  const address = await app.listen(0, '127.0.0.1');
  const port = address.port;
  const clients = [];
  t.after(async () => {
    clients.forEach(client => client.destroy());
    await bounded(app.close(), 'server cleanup did not finish');
  });
  async function connect(sessionId) {
    const client = new Client(`ws://127.0.0.1:${port}/ws`);
    clients.push(client);
    await bounded(new Promise((resolve, reject) => {
      client.ws.once('open', resolve);
      client.ws.once('error', reject);
    }), 'WebSocket did not connect');
    client.send({type: 'hello', ...(sessionId ? {sessionId} : {})});
    await client.wait(m => m.type === 'welcome');
    return client;
  }
  return {app, port, base: `http://127.0.0.1:${port}`, connect};
}

async function pair(f) {
  const a = await f.connect();
  let mark = a.mark;
  a.send({type: 'create', nickname: '实验员甲'});
  const created = await a.room(room => room.status === 'lobby', mark);
  const code = created.room.code;
  const b = await f.connect();
  mark = b.mark;
  const am = a.mark;
  b.send({type: 'join', code, nickname: '实验员乙'});
  await b.room(room => room.players.length === 2, mark);
  await a.room(room => room.players.length === 2, am);
  return {a, b, code};
}

async function start(a, b) {
  const am = a.mark, bm = b.mark;
  a.send({type: 'ready', ready: true});
  b.send({type: 'ready', ready: true});
  const [sa, sb] = await Promise.all([
    a.room(room => room.status === 'playing', am),
    b.room(room => room.status === 'playing', bm)
  ]);
  return [sa, sb];
}

function solution(state) {
  const question = QUESTIONS.find(q => q.id === state.room.question.id);
  assert.ok(question, 'every public question must map to the server question bank');
  return {reactants: question.reactants, conditions: question.conditions};
}

async function answer(client, state, recipe = solution(state), extra = {}) {
  const mark = client.mark;
  client.send({type: 'submit', roundId: state.room.roundId, ...recipe, ...extra});
  return client.wait(m => m.type === 'answer' || m.type === 'error', mark);
}

const wrongRecipe = {reactants: ['Cu', 'HCl'], conditions: ['room']};

test('HTTP serves the lab and health endpoint, keeping server and test files private', async t => {
  const f = await fixture(t);
  const home = await fetch(f.base + '/');
  assert.equal(home.status, 200);
  assert.match(await home.text(), /Reaction Theater/);
  const health = await fetch(f.base + '/api/health');
  assert.equal(health.status, 200);
  assert.match(health.headers.get('content-type'), /json/);
  assert.equal((await fetch(f.base + '/src/app/main.js')).status, 200);
  for (const file of ['/server/questions.cjs', '/tests/chem.test.mjs', '/package.json', '/.git/config', '/node_modules/ws/package.json']) {
    assert.ok([403, 404].includes((await fetch(f.base + file)).status), `private resource is blocked: ${file}`);
  }
  const traversed = await bounded(new Promise((resolve, reject) => {
    const request = http.get({host: '127.0.0.1', port: f.port, path: '/..%2f..%2fpackage.json'}, response => {
      response.resume(); response.once('end', () => resolve(response.statusCode));
    });
    request.once('error', reject);
  }), 'path traversal request timed out');
  assert.ok([400, 403, 404].includes(traversed));
});

test('room codes join two independent players, reject a third, and require both ready', async t => {
  const f = await fixture(t);
  const {a, b, code} = await pair(f);
  assert.match(code, /^[A-Z0-9]{6}$/);
  assert.notEqual(a.playerId, b.playerId);
  assert.notEqual(a.sessionId, b.sessionId);
  assert.equal(a.state.me, a.playerId);
  assert.equal(b.state.me, b.playerId);
  const third = await f.connect();
  const tm = third.mark;
  third.send({type: 'join', code, nickname: '第三位实验员'});
  await third.wait(m => m.type === 'error', tm);
  assert.equal(a.state.room.players.length, 2);
  let am = a.mark;
  a.send({type: 'ready', ready: true});
  const waiting = await a.room(room => room.players.find(p => p.id === a.playerId).ready, am);
  assert.equal(waiting.room.status, 'lobby');
  am = a.mark;
  const bm = b.mark;
  b.send({type: 'ready', ready: true});
  const countdown = await a.room(room => room.status === 'countdown', am);
  assert.ok(Number.isFinite(countdown.room.startsAt));
  const [sa, sb] = await Promise.all([
    a.room(room => room.status === 'playing', am),
    b.room(room => room.status === 'playing', bm)
  ]);
  assert.equal(sa.room.roundId, sb.room.roundId);
  assert.equal(sa.room.question.id, sb.room.question.id);
  assert.equal(sa.room.endsAt, sb.room.endsAt);
  assert.equal(sa.room.solution, null);
  assert.equal(sa.room.question.reactants, undefined);
  assert.equal(sa.room.question.conditions, undefined);
  assert.equal(JSON.stringify(sa.room).includes(a.sessionId), false, 'resume tokens must not enter public room state');
  assert.equal(JSON.stringify(sa.room).includes(b.sessionId), false);
});

test('wrong reactions can retry, the server scores, and duplicate or stale answers cannot score twice', async t => {
  const f = await fixture(t, {intermissionMs: 60});
  const {a, b} = await pair(f);
  const [state] = await start(a, b);
  const bad = await answer(a, state, wrongRecipe);
  assert.equal(bad.type, 'answer');
  assert.equal(bad.ok, false);
  const accepted = await answer(a, state, solution(state), {score: 999999, earned: 999999});
  assert.equal(accepted.type, 'answer');
  assert.equal(accepted.ok, true);
  assert.ok(accepted.earned >= 30 && accepted.earned <= 140, 'one wrong attempt reduces the maximum award');
  const duplicate = await answer(a, state);
  assert.ok(duplicate.type === 'error' || duplicate.ok === false);
  const am = a.mark;
  const second = await answer(b, state);
  assert.equal(second.ok, true);
  const result = await a.room(room => room.status === 'round-result', am);
  const record = result.room.roundResults[0].players.find(p => p.playerId === a.playerId);
  assert.equal(record.correct, true);
  assert.equal(record.attempts, 2);
  const duration = state.room.endsAt - state.room.startsAt;
  const expected = Math.max(30, 100 + Math.ceil(50 * Math.max(0, duration - record.elapsedMs) / duration) - 10);
  assert.equal(record.earned, expected);
  assert.equal(record.earned, accepted.earned);
  assert.equal(result.room.players.find(p => p.id === a.playerId).score, accepted.earned);
  assert.ok(result.room.solution?.equationText);
  const next = await a.room(room => room.status === 'playing' && room.roundIndex === 1, am);
  assert.notEqual(next.room.roundId, state.room.roundId);
  const late = await answer(a, state);
  assert.ok(late.type === 'error' || late.ok === false);
  assert.equal(a.state.room.players.find(p => p.id === a.playerId).score, accepted.earned);
});

test('five rounds conclude with server-calculated scores and a two-sided rematch', async t => {
  const f = await fixture(t, {intermissionMs: 30});
  const {a, b} = await pair(f);
  let [state] = await start(a, b);
  let totalA = 0, totalB = 0;
  for (let round = 0; round < 5; round++) {
    assert.equal(state.room.roundIndex, round);
    assert.equal(state.room.totalRounds, 5);
    assert.equal(state.room.solution, null);
    assert.equal((await answer(b, state, wrongRecipe)).ok, false);
    const acceptedA = await answer(a, state);
    assert.equal(acceptedA.ok, true);
    totalA += acceptedA.earned;
    const mark = a.mark;
    const acceptedB = await answer(b, state);
    assert.equal(acceptedB.ok, true);
    totalB += acceptedB.earned;
    if (round < 4) state = await a.room(room => room.status === 'playing' && room.roundIndex === round + 1, mark);
    else state = await a.room(room => room.status === 'finished', mark);
  }
  assert.equal(state.room.roundResults.length, 5);
  assert.equal(state.room.players.find(p => p.id === a.playerId).score, totalA);
  assert.equal(state.room.players.find(p => p.id === b.playerId).score, totalB);
  assert.ok(totalA > totalB);
  assert.equal(state.room.winnerId, a.playerId);
  assert.equal(state.room.finishReason, 'score');
  assert.ok(state.room.solution?.equationText);
  let mark = a.mark;
  a.send({type: 'rematch'});
  const waiting = await a.room(room => room.players.find(p => p.id === a.playerId).rematchReady, mark);
  assert.equal(waiting.room.status, 'finished', 'one player cannot silently restart the opponent');
  mark = a.mark;
  b.send({type: 'rematch'});
  const restarted = await a.room(room => room.status === 'playing', mark);
  assert.equal(restarted.room.roundIndex, 0);
  assert.equal(restarted.room.roundResults.length, 0);
  assert.ok(restarted.room.players.every(p => p.score === 0));
});

test('the round deadline closes unanswered games and rejects an answer sent afterwards', async t => {
  const f = await fixture(t, {roundMs: 100, countdownMs: 10, totalRounds: 1});
  const {a, b} = await pair(f);
  const [state] = await start(a, b);
  const finished = await a.room(room => room.status === 'finished');
  assert.ok(finished.room.players.every(p => p.score === 0));
  assert.equal(finished.room.winnerId, null);
  assert.equal(finished.room.roundResults[0].players.every(p => p.correct === false), true);
  const late = await answer(a, state);
  assert.ok(late.type === 'error' || late.ok === false);
});

test('explicit departure ends an active match and frees the departing player', async t => {
  const f = await fixture(t);
  const {a, b} = await pair(f);
  await start(a, b);
  const am = a.mark, bm = b.mark;
  b.send({type: 'leave'});
  const winner = await a.room(room => room.status === 'finished', am);
  assert.equal(winner.room.finishReason, 'opponent_left');
  assert.equal(winner.room.winnerId, a.playerId);
  await b.wait(m => m.type === 'state' && m.room === null, bm);
  const mark = b.mark;
  b.send({type: 'create', nickname: '下一场'});
  await b.room(room => room.status === 'lobby' && room.players.length === 1, mark);
});

test('reconnection within the grace period restores identity, room, score and answered status', async t => {
  const f = await fixture(t, {disconnectGraceMs: 1000});
  const {a, b} = await pair(f);
  const [state] = await start(a, b);
  const accepted = await answer(b, state);
  assert.equal(accepted.ok, true);
  const token = b.sessionId, id = b.playerId, mark = a.mark;
  b.ws.terminate();
  await a.room(room => room.players.find(p => p.id === id)?.connected === false, mark);
  const reconnected = await f.connect(token);
  assert.equal(reconnected.playerId, id);
  const restored = await reconnected.room(room => room.status === 'playing' && room.players.find(p => p.id === id)?.connected);
  assert.equal(restored.room.code, state.room.code);
  assert.equal(restored.room.roundId, state.room.roundId);
  const player = restored.room.players.find(p => p.id === id);
  assert.equal(player.score, accepted.earned);
  assert.equal(player.answered, true);
  assert.equal((await answer(a, state)).ok, true);
});

test('a disconnect beyond the grace period produces an opponent-left victory', async t => {
  const f = await fixture(t, {disconnectGraceMs: 70});
  const {a, b} = await pair(f);
  await start(a, b);
  const mark = a.mark;
  b.ws.terminate();
  const finished = await a.room(room => room.status === 'finished', mark);
  assert.equal(finished.room.finishReason, 'opponent_left');
  assert.equal(finished.room.winnerId, a.playerId);
});

test('malformed commands do not change another player or room', async t => {
  const f = await fixture(t);
  const {a, b} = await pair(f);
  await start(a, b);
  const mark = a.mark;
  a.send({type: 'submit', roundId: a.state.room.roundId, reactants: ['not-a-species'], conditions: ['room'], playerId: b.playerId, score: 1000000});
  const rejected = await a.wait(m => m.type === 'answer' || m.type === 'error', mark);
  assert.ok(rejected.type === 'error' || rejected.ok === false);
  assert.equal(a.state.room.players.find(p => p.id === b.playerId).score, 0);
});
