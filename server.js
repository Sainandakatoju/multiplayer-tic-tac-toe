const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'tic_tac_toe.html'));
});

// Map indexes to layout tracking lines
const winCombos = [
  { combo: [0, 1, 2], lineClass: 'line-h-0' },
  { combo: [3, 4, 5], lineClass: 'line-h-1' },
  { combo: [6, 7, 8], lineClass: 'line-h-2' },
  { combo: [0, 3, 6], lineClass: 'line-v-0' },
  { combo: [1, 4, 7], lineClass: 'line-v-1' },
  { combo: [2, 5, 8], lineClass: 'line-v-2' },
  { combo: [0, 4, 8], lineClass: 'line-d-main' },
  { combo: [2, 4, 6], lineClass: 'line-d-anti' }
];

let state = {
  board: Array(9).fill(''),
  current: 'X',
  done: false,
  winner: null,
  winPattern: [],
  winLineClass: '',
  scores: { X: 0, O: 0, D: 0 },
  active: false,
  playerDetails: { X: { name: '', avatar: '' }, O: { name: '', avatar: '' } }
};

let players = { X: null, O: null };

io.on('connection', (socket) => {

  socket.on('registerPlayer', (data) => {
    if (!players.X) {
      players.X = socket.id;
      state.playerDetails.X = { name: data.name, avatar: data.avatar };
      socket.emit('assignRole', 'X');
    } else if (!players.O) {
      players.O = socket.id;
      state.playerDetails.O = { name: data.name, avatar: data.avatar };
      socket.emit('assignRole', 'O');
      state.active = true;
    } else {
      socket.emit('assignRole', 'Spectator');
    }
    io.emit('gameState', state);
  });

  socket.emit('gameState', state);

  socket.on('move', (index) => {
    const role = players.X === socket.id ? 'X' : (players.O === socket.id ? 'O' : null);
    
    // ANTI-CHEAT VALIDATION LAYER:
    // Ensures matching parameters: Active room, incomplete game, empty square, and exact turn assignment identity
    if (!state.active || state.done || state.board[index] || state.current !== role) {
      console.log(`Aborted unauthorized move attempt by socket ID: ${socket.id}`);
      return; 
    }

    state.board[index] = state.current;
    
    let activeMatch = null;
    for (const item of winCombos) {
      const [a, b, c] = item.combo;
      if (state.board[a] && state.board[a] === state.board[b] && state.board[b] === state.board[c]) {
        activeMatch = item;
        break;
      }
    }

    if (activeMatch) {
      state.done = true;
      state.winner = state.current;
      state.winPattern = activeMatch.combo;
      state.winLineClass = activeMatch.lineClass;
      state.scores[state.current]++;
    } else if (state.board.every(v => v !== '')) {
      state.done = true;
      state.winner = 'D';
      state.scores.D++;
    } else {
      state.current = state.current === 'X' ? 'O' : 'X';
    }

    io.emit('gameState', state);
  });

  socket.on('restart', () => {
    state.board = Array(9).fill('');
    state.current = 'X';
    state.done = false;
    state.winner = null;
    state.winPattern = [];
    state.winLineClass = '';
    io.emit('gameState', state);
  });

  socket.on('disconnect', () => {
    if (socket.id === players.X) {
      players.X = null;
      state.playerDetails.X = { name: '', avatar: '' };
      state.active = false;
    } else if (socket.id === players.O) {
      players.O = null;
      state.playerDetails.O = { name: '', avatar: '' };
      state.active = false;
    }
    io.emit('gameState', state);
  });
});

const PORT = 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Secure server running on port ${PORT}`);
});