const socket = io();
const cells = document.querySelectorAll(".cell");
const status = document.getElementById("status");
const restartBtn = document.getElementById("restartBtn");
let symbol = null;

socket.on("message", (msg) => {
  status.innerText = msg;
});

socket.on("start", (playerSymbol) => {
  symbol = playerSymbol;
  status.innerText = `You are player ${symbol}`;
});

socket.on("update", ({ index, value }) => {
  cells[index].innerText = value;
});

socket.on("restart", () => {
  cells.forEach(cell => cell.innerText = "");
  restartBtn.style.display = "none";
});

socket.on("gameOver", () => {
  restartBtn.style.display = "inline-block";
});

cells.forEach(cell => {
  cell.addEventListener("click", () => {
    const index = cell.getAttribute("data-index");
    if (cell.innerText === "") {
      socket.emit("move", index);
    }
  });
});

restartBtn.addEventListener("click", () => {
  socket.emit("restart");
});
