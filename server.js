const express = require("express");
const http = require("http");
const socketIO = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = socketIO(server);

const PORT = 3000;

app.use(express.static(path.join(__dirname, "public")));

let rooms = {}; 

io.on("connection", (socket) => {
  console.log("New connection:", socket.id);

  socket.on("join", ({ room, username }) => {
    if (!rooms[room]) {
      rooms[room] = {
        players: [],
        board: Array(9).fill(null),
        currentPlayer: "X",
        leaderboard: {},
        gameActive: true,
      };
    }

    const roomData = rooms[room];

    if (roomData.players.length >= 2) {
      socket.emit("message", "Room full");
      return;
    }

    const symbol = roomData.players.length === 0 ? "X" : "O";

    socket.join(room);
    socket.room = room;
    socket.username = username;
    socket.symbol = symbol;

    roomData.players.push(socket);
    roomData.leaderboard[username] = roomData.leaderboard[username] || {
      wins: 0,
      losses: 0,
      draws: 0,
      symbol,
    };

    socket.emit("message", `Welcome ${username}, you are ${symbol}`);
    io.to(room).emit("leaderboard", roomData.leaderboard);

    if (roomData.players.length === 2) {
      roomData.players.forEach((s) =>
        s.emit("start", {
          symbol: s.symbol,
          opponent: roomData.players.find((p) => p !== s).username,
        })
      );
    }
  });

  socket.on("move", (index) => {
    const room = socket.room;
    const roomData = rooms[room];
    if (
      !room ||
      !roomData ||
      !roomData.gameActive ||
      roomData.board[index] ||
      socket.symbol !== roomData.currentPlayer
    )
      return;

    roomData.board[index] = socket.symbol;
    io.to(room).emit("update", { index, value: socket.symbol });

    const winner = checkWinner(roomData.board);
    if (winner) {
      roomData.leaderboard[socket.username].wins++;
      const opponent = roomData.players.find((p) => p !== socket);
      if (opponent) roomData.leaderboard[opponent.username].losses++;

      io.to(room).emit("message", `${socket.username} wins!`);
      io.to(room).emit("leaderboard", roomData.leaderboard);
      io.to(room).emit("gameOver");
      roomData.gameActive = false;
    } else if (!roomData.board.includes(null)) {
    
      roomData.players.forEach((p) => {
        roomData.leaderboard[p.username].draws++;
      });
      io.to(room).emit("message", "It's a draw!");
      io.to(room).emit("leaderboard", roomData.leaderboard);
      io.to(room).emit("gameOver");
      roomData.gameActive = false;
    } else {
      roomData.currentPlayer = roomData.currentPlayer === "X" ? "O" : "X";
    }
  });

  socket.on("restart", () => {
    const room = socket.room;
    const roomData = rooms[room];
    if (!roomData) return;

    roomData.board = Array(9).fill(null);
    roomData.currentPlayer = "X";
    roomData.gameActive = true;
    io.to(room).emit("restart");
    io.to(room).emit("message", "Game restarted!");
  });

  socket.on("disconnect", () => {
    const room = socket.room;
    const roomData = rooms[room];
    if (roomData) {
      roomData.players = roomData.players.filter((p) => p !== socket);
      if (roomData.players.length === 0) {
        delete rooms[room]; 
      } else {
        io.to(room).emit("message", `${socket.username} disconnected.`);
        io.to(room).emit("restart");
        roomData.board = Array(9).fill(null);
        roomData.currentPlayer = "X";
        roomData.gameActive = true;
      }
    }
  });
});

function checkWinner(board) {
  const wins = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ];
  return wins.some((combo) =>
    combo.every((i) => board[i] && board[i] === board[combo[0]])
  );
}

server.listen(PORT, () => {
  console.log(`Server running at http://192.168.1.16:3000`);
});
