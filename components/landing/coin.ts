// Works out where every speck of gold belongs: once on the coin, and once on the
// mountains. This runs one time, when the front page opens. After that the graphics
// chip moves the specks between the two (see GoldDust.tsx).

export const DEPTH = 46; // how far back the mountains go
const RIDGES = 20; // how many you see at once
const THICK = 0.09; // half the coin's thickness. Its radius is 1

// The rupee sign, as a small picture: 0 is flat metal and 1 is raised. Reading between
// its pixels gives the sign soft, rounded edges, like a real coin.
function rupeeSign() {
  const size = 200;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const pen = canvas.getContext("2d", { willReadFrequently: true })!;
  pen.font = `700 ${size * 0.62}px ${getComputedStyle(document.body).fontFamily}`;
  pen.textAlign = "center";
  pen.textBaseline = "alphabetic";
  const box = pen.measureText("₹");
  pen.fillText("₹", size / 2, size / 2 + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2);
  const pixels = pen.getImageData(0, 0, size, size).data;
  const at = (x: number, y: number) => pixels[(Math.min(size - 1, Math.max(0, y)) * size + Math.min(size - 1, Math.max(0, x))) * 4 + 3] / 255;
  return (x: number, y: number) => {
    const across = (x * 0.5 + 0.5) * size;
    const down = (0.5 - y * 0.5) * size;
    const [left, top] = [Math.floor(across), Math.floor(down)];
    const [a, b] = [across - left, down - top];
    return (at(left, top) * (1 - a) + at(left + 1, top) * a) * (1 - b) + (at(left, top + 1) * (1 - a) + at(left + 1, top + 1) * a) * b;
  };
}

const step = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

const SLICE = 5000; // specks to place before letting the browser do something else
const breathe = () => new Promise((done) => setTimeout(done));

export type Gold = Record<"coin" | "face" | "shine" | "land" | "chance", Float32Array>;

// "prices" has one row per company, each number from 0 to 255. The work is done in small
// slices, so scrolling and clicking never have to wait for it.
export async function placeGold(count: number, prices: number[][]): Promise<Gold> {
  const coin = new Float32Array(count * 3); // where it sits on the coin
  const face = new Float32Array(count * 3); // which way the metal faces there
  const shine = new Float32Array(count); // raised parts are brighter
  const land = new Float32Array(count * 4); // across, height, depth, brightness
  const chance = new Float32Array(count * 4); // random numbers, so no two move alike

  const sign = rupeeSign();
  // How far the metal is raised: the sign, a ring of beads, and the rim.
  const raised = (x: number, y: number) => {
    const away = Math.hypot(x, y);
    const turn = (Math.atan2(y, x) / (2 * Math.PI)) * 72;
    const bead = Math.hypot((turn - Math.round(turn)) * ((2 * Math.PI * away) / 72), away - 0.82);
    return Math.max(sign(x, y), step(0.88, 0.91, away), step(0.028, 0.014, bead) * 0.9);
  };

  const price = (row: number, across: number) => {
    const line = prices[(row % RIDGES) % prices.length]; // the last ridge meets the first
    const place = across * (line.length - 1);
    const left = Math.floor(place);
    return (line[left] + ((line[left + 1] ?? line[left]) - line[left]) * (place - left)) / 255;
  };
  const ground = (across: number, row: number) => {
    const first = Math.floor(row);
    const between = step(0, 1, row - first);
    const height = price(first, across) * (1 - between) + price(first + 1, across) * between;
    return height * (0.62 + 0.38 * Math.cos(2 * Math.PI * row));
  };

  for (let i = 0; i < count; i++) {
    if (i % SLICE === 0) await breathe();
    chance.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);

    const around = Math.random() * 2 * Math.PI;
    if (Math.random() < 0.13) {
      // The edge, with the fine grooves a coin has.
      const groove = Math.sin(around * 130) * 0.55;
      coin.set([Math.cos(around), Math.sin(around), (Math.random() * 2 - 1) * THICK], i * 3);
      face.set([Math.cos(around + groove), Math.sin(around + groove), 0], i * 3);
      shine[i] = 0.9;
    } else {
      const away = Math.sqrt(Math.random());
      const [x, y] = [Math.cos(around) * away, Math.sin(around) * away];
      const side = Math.random() < 0.5 ? 1 : -1;
      const height = raised(x, y);
      const small = 0.012;
      const slopeX = (raised(x + small, y) - raised(x - small, y)) * 0.9;
      const slopeY = (raised(x, y + small) - raised(x, y - small)) * 0.9;
      const long = Math.hypot(slopeX, slopeY, 1);
      // The back is the front turned around, so the sign reads correctly on both sides.
      coin.set([x * side, y, (THICK + height * 0.035) * side], i * 3);
      face.set([(-slopeX / long) * side, -slopeY / long, side / long], i * 3);
      shine[i] = 0.4 + 0.74 * height;
    }

    // The mountains. A third of the gold draws the price lines, the rest the slopes.
    const onLine = Math.random() < 0.36;
    const row = Math.floor(Math.random() * RIDGES) + (onLine ? 0 : Math.random());
    const across = 0.5 + (Math.random() - 0.5) * (0.45 + 0.55 * Math.random());
    const height = ground(across, row);
    const slope = (ground(Math.min(1, across + 0.012), row) - ground(Math.max(0, across - 0.012), row)) * 9;
    land.set([across, height, (row / RIDGES) * DEPTH, onLine ? 1 : 0.14 + 0.5 * Math.max(0, Math.min(1, 0.35 - slope))], i * 4);
  }
  return { coin, face, shine, land, chance };
}
