// Original multilayer backgrounds. Design coordinates are 1600 x 900.
// A cycle is 12 seconds. All moving layers repeat on integral periods.
window.drawWorld = function (theme) {
  const W = 1600,
    H = 900,
    tau = 2 * Math.PI,
    { sin, cos, pow } = Math;
  const dalat = theme === "dalat",
    quay = theme === "hoian",
    space = theme === "space";
  const dragon = !(dalat || quay || space);
  let seed = 777;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  function canvas() {
    const el = document.createElement("canvas");
    el.width = 1920;
    el.height = 1080;
    const c = el.getContext("2d");
    c.scale(1.2, 1.2);
    return c;
  }
  const sky = canvas(),
    town = canvas(),
    foreground = canvas(),
    movie = canvas();
  let c = sky;
  function gradient(y, h, ...colors) {
    const g = c.createLinearGradient(0, y, 0, y + h);
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    return g;
  }
  function box(color, x, y, w, h) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function oval(color, x, y, w, h = w, r = 0) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, w, h, r, 0, tau);
    c.fill();
  }
  function path(color, d, width = 0) {
    const p = new Path2D(d);
    if (width) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke(p);
    } else {
      c.fillStyle = color;
      c.fill(p);
    }
  }
  function line(col, x, y, u, v, w = 1) {
    path(col, "M" + x + " " + y + "L" + u + " " + v, w);
  }
  function glow(col, x, y, r) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(1, col.slice(0, 7) + "00");
    oval(g, x, y, r);
  }
  function at(x, y, s, fn) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    fn();
    c.restore();
  }
  function star(x, y, r, col) {
    at(x, y, r, () =>
      path(
        col,
        "M0 -1 Q.08 -.06 .75 0 Q.07 .05 0 1 Q-.07 .06 -.75 0 Q-.07 -.07 0 -1",
      ),
    );
  }
  const palette = dalat
    ? ["#514990", "#c492da", "#ffbea4", "#ffe5ae"]
    : quay
      ? ["#131441", "#373377", "#bf527b", "#ffbb77"]
      : dragon
        ? ["#1568b3", "#50cbe2", "#bef9ed", "#fff8c4"]
        : ["#070725", "#291359", "#422689", "#173060"];
  box(gradient(0, 480, ...palette), 0, 0, W, H);
  function cloud(x, y, r, shade, top) {
    at(x, y, r, () => {
      for (let j = 0; j < 46; j++) {
        const u = rand() * 260 - 130,
          h = 8 + rand() * 39 * (1 - Math.abs(u) / 150);
        oval(top, u, -h * 0.53, h * 1.4, h);
        oval(shade, u, 3 - h * 0.29, h * 1.5, h * 0.86);
      }
      for (let j = 0; j < 12; j++)
        oval(
          shade,
          rand() * 240 - 120,
          rand() * 14,
          rand() * 85 + 12,
          rand() * 4,
        );
    });
  }
  if (space) {
    for (let i = 0; i < 1300; i++) {
      const x = rand() * W,
        y = 550 - x * 0.32 + sin(x * 0.008) * 50 + (rand() + rand() - 1) * 285;
      glow(
        ["#ad62fc14", "#287efc14", "#eb458914", "#65bbff12"][i % 4],
        x,
        y,
        rand() * 130 + 6,
      );
    }
    for (let i = 0; i < 4100; i++)
      oval("#e1ecffbb", rand() * W, rand() * H, rand() ** 5 * 1.4 + 0.25);
    function planet(x, y, r, col, ring) {
      at(x, y, r / 100, () => {
        c.rotate(-0.34);
        glow(col + "77", 0, 0, 172);
        const rings = () => {
          for (let i = 126; i < 182; i += 2) {
            c.strokeStyle =
              i % 8 === 0 ? "#ffe9daaa" : i < 145 ? "#e39dff55" : "#88edff77";
            c.lineWidth = i === 160 ? 3 : 1.3;
            c.beginPath();
            c.ellipse(0, 0, i, i * 0.234, 0, 0, ring);
            c.stroke();
          }
        };
        if (ring) {
          ring = tau;
          rings();
        }
        c.save();
        c.beginPath();
        c.arc(0, 0, 100, 0, tau);
        c.clip();
        box(
          gradient(-100, 200, "#ffefe6", col, "#3d226a", "#14103c"),
          -100,
          -100,
          200,
          200,
        );
        for (let i = 0; i < 66; i++) {
          const v = rand() * 190 - 95;
          path(
            i % 3 ? "#ffd8ed30" : "#38087a33",
            "M-105 " + v + "q100 17 210 0",
            rand() * 5,
          );
        }
        const shade = c.createRadialGradient(44, 38, 43, 44, 38, 144);
        shade.addColorStop(0, "#0a0634f9");
        shade.addColorStop(0.82, "#12094768");
        shade.addColorStop(1, "#ffffff00");
        oval(shade, 0, 0, 100);
        c.restore();
        if (ring) {
          ring = Math.PI;
          rings();
        }
      });
    }
    planet(189, 198, 128, "#fb82c0", true);
    planet(1240, 556, 188, "#6c85ff", false);
    planet(75, 761, 59, "#36ddec", false);
  } else {
    const x = dalat ? 263 : quay ? 243 : 1000;
    glow("#ffe6a9b8", x, 143, 193);
    oval("#fff7da", x, 143, dalat ? 50 : 66);
    for (let j = 0; j < 28; j++)
      cloud(
        rand() * W,
        rand() * 223 + 90,
        rand() * 0.8 + 0.32,
        dragon ? "#ffffff77" : "#ffd4cb40",
        dragon ? "#fffbe399" : "#ffd0b456",
      );
    for (let k = 0; k < 4; k++) {
      let d = "M0 950";
      for (let i = 0; i <= W; i += 4) {
        const y =
          275 +
          48 * k +
          46 * sin(i * 0.012 + k * 4) +
          26 * sin(i * 0.024 + 4 * k) +
          7 * sin(i * 0.105) +
          rand() * 6;
        d += "L" + i + " " + y;
      }
      path(
        (dragon
          ? ["#78cbd7", "#4da6bd", "#3988a2", "#216285"]
          : dalat
            ? ["#bc87b0", "#886ca2", "#645786", "#3f426c"]
            : ["#994271", "#683465", "#482e5d", "#282451"])[k],
        d + "V950Z",
      );
    }
  }
  const lights = [];
  function pine(x, y, s, col, rim) {
    at(x, y, s, () => {
      path(col, "M-6 0 L0 -248 L7 0Z");
      for (let i = 1; i < 11; i++) {
        const r = 6 + i * 4.8,
          v = -255 + i * 20;
        for (let j = -1; j <= 1; j += 2) {
          c.save();
          c.scale(j, 1);
          path(
            col,
            "M0 " +
              (v - 24) +
              "q" +
              r * 0.5 +
              " 37 " +
              r +
              " 43l-13 -2 7 8 -16 -5 4 7 -22 -5H0Z",
          );
          path(
            rim,
            "M0 " +
              (v - 24) +
              "q" +
              r * 0.5 +
              " 37 " +
              r +
              " 43l-14 -6 4 6 -16 -13Z",
          );
          c.restore();
        }
      }
    });
  }
  function house(x, y, s) {
    at(x, y, s, () => {
      const wall = quay ? "#ac4941" : "#ecd1be",
        trim = quay ? "#541d36" : "#52345b";
      box(trim, -63, -122, 126, 122);
      box(wall, -59, -119, 118, 119);
      for (let i = 0; i < 2; i++) {
        const h = -109 + 56 * i;
        for (let j = -2; j <= 2; j++) {
          const a = j * 22;
          box(trim, a - 10, h, 20, 44);
          box(gradient(h, 38, "#ff8736", "#fff6a1"), a - 7, h + 3, 14, 35);
          box(trim, a - 7, h + 12, 14, 2);
          box(trim, a - 1, h, 2, 40);
        }
        box(trim, -65, h + 29, 130, 3);
        for (let n = -64; n < 65; n += 7) box(trim, n, h + 29, 2, 16);
        box(trim, -69, h + 43, 138, 5);
        if (quay) {
          c.save();
          c.translate(0, h);
          path("#231932", "M-82 -10Q-54 -3 -47 -36H47Q54 -3 82 -10L68 4H-68Z");
          for (let n = -46; n < 47; n += 5)
            line("#574063", n, -34, n * 1.43, -4, 2);
          path("#ffba59", "M-81 -10Q-60 3 0 -2Q60 3 81 -10", 3);
          c.restore();
        }
      }
      if (!quay) {
        box(trim, 23, -184, 13, 58);
        path("#573252", "M-81 -114L-18 -192H49L83 -114Z");
        for (let j = 0; j < 9; j++)
          line(
            "#a65e77",
            -17 - j * 6,
            -186 + j * 8,
            49 + j * 3,
            -186 + j * 8,
            3,
          );
        path(wall, "M-66 -108L-23 -181L23 -108Z");
        path(trim, "M-76 -108L-23 -187L29 -108", 7);
        oval(trim, -23, -139, 14);
        oval("#ffe278", -23, -139, 10);
        box(trim, -24, -149, 2, 21);
        box(trim, -33, -140, 21, 2);
      }
      glow("#ff993f77", 0, -63, 92);
    });
    lights.push([x, y - 42 * s, 54 * s]);
  }
  function pagoda(x, y, s) {
    at(x, y, s, () => {
      for (let i = 0; i < 4; i++)
        at(0, -i * 60, 1 - i * 0.125, () => {
          box("#883032", -55, -68, 110, 78);
          box("#ffd168", -46, -60, 92, 58);
          for (let j = -48; j <= 48; j += 12) box("#753136", j, -60, 4, 63);
          box("#651e39", -62, -17, 124, 6);
          path(
            "#183856",
            "M-110 -73 Q-53 -48 0 -131Q53 -48 110 -73L78 -52H-78Z",
          );
          path("#ffb932", "M-108 -75Q-68 -52 0 -68Q68 -52 108 -75L86 -59H-86Z");
          path("#fff4ac", "M-110 -75Q-57 -57 0 -128Q57 -57 110 -75", 3);
        });
      line("#ffcf47", 0, -251, 0, -298, 5);
      oval("#fff78e", 0, -293, 7);
    });
  }
  const water = dalat || quay;
  if (water) {
    c = town;
    if (dalat)
      for (let i = 0; i < 185; i++)
        pine(rand() * W, 469, rand() * 0.64 + 0.27, "#203558", "#446579");
    for (let i = 0; i < 16; i++) {
      if (dalat && i % 3 === 1)
        pine(i * 110, 476, 0.35 + rand() * 0.4, "#16274c", "#2f5861");
      else
        house(i * 110, 478, quay ? 0.79 + rand() * 0.56 : 0.32 + rand() * 0.65);
    }
    if (quay) pagoda(1230, 465, 1.08);
    box("#221d43", 0, 468, W, 14);
    for (let i = 0; i < 300; i++)
      oval(
        i % 2 ? "#f39f54" : "#89568c",
        rand() * W,
        470 + rand() * 8,
        rand() * 7,
        1,
      );
    c = sky;
    c.drawImage(town.canvas, 0, 0, W, H);
    c.save();
    c.translate(0, 964);
    c.scale(1, -1);
    c.drawImage(town.canvas, 0, 0, W, H);
    c.restore();
    box(
      gradient(482, 418, "#25265a88", "#232753c7", "#141739"),
      0,
      482,
      W,
      418,
    );
    for (let i = 0; i < 5000; i++) {
      const y = rand() * 418;
      oval(
        i % 5 ? "#ffb8bf38" : "#5552ab7a",
        rand() * W,
        y + 482,
        rand() * (4 + y * 0.048),
        rand() * 1.5,
      );
    }
  }
  const falls = [];
  if (dragon) {
    for (const [x, y, s] of [
      [495, 223, 0.32],
      [1000, 320, 0.56],
      [1219, 407, 1.15],
      [136, 386, 0.98],
      [1460, 292, 0.63],
      [98, 734, 0.56],
      [1280, 775, 0.65],
    ]) {
      at(x, y, s, () => {
        path(
          "#204467",
          "M-142 0L-97 154L-63 167L-42 247L-15 225L19 327L69 138L87 152L138 0Z",
        );
        for (let i = -12; i <= 12; i++) {
          const h = 248 - Math.abs(i) * 17 + rand() * 76;
          const u = i * 11;
          const shift = -u * 0.61 + rand() * 23;
          path(
            ["#1b385e", "#325078", "#246072", "#488988"][i % 4],
            "M" + u + " 0l22 0 " + shift + " " + h + " -25 -42Z",
          );
          line("#85bda0", u + 1, 6, u + shift * 0.5, h * 0.57, 2);
          oval("#138673", u, -3, 22, 12);
          oval("#9bd444", u, -12, 17, 7);
        }
        pagoda(0, -18, 0.82);
        for (const side of [-1, 1])
          for (let j = 0; j < 5; j++)
            pine(
              side * (65 + j * 12),
              -10,
              0.21 + rand() * 0.4,
              "#105164",
              "#21936a",
            );
      });
      falls.push([x - 58 * s, y, s], [x + 88 * s, y, s * 0.49]);
    }
    for (let i = 0; i < 24; i++)
      cloud(
        rand() * W,
        620 + rand() * 340,
        rand() * 1.52 + 0.8,
        "#a9dee8",
        "#fff9de",
      );
  }
  c = foreground;
  function flowers(x, y, r, colors) {
    for (let i = 0; i < 245; i++) {
      const a = rand() * tau,
        d = r * Math.sqrt(rand()),
        u = x + d * cos(a),
        v = y + d * sin(a) * 0.65;
      const size = (0.055 + rand() * 0.12) * r;
      for (let j = 0; j < 5; j++) {
        const h = (j * tau) / 5;
        oval(
          colors[i % colors.length],
          u + size * 0.57 * cos(h),
          v + size * 0.57 * sin(h),
          size * 0.44,
          size * 0.31,
          h,
        );
      }
      oval("#fff7af", u, v, size * 0.17);
    }
  }
  if (!space) {
    if (dalat) {
      for (let i = 0; i < 10; i++)
        pine(
          i < 5 ? i * 39 - 39 : 1160 + i * 41,
          647 + i * 12,
          2.46 - rand() * 1.6,
          "#102346",
          "#275462",
        );
      pine(15, 851, 3.1, "#0e1837", "#183952");
    }
    for (let j = 0; j < 2; j++) {
      c.save();
      if (j) {
        c.translate(W, 0);
        c.scale(-1, 1);
      }
      path("#171735", "M0 564Q53 692 132 754Q277 810 509 900H0Z");
      for (let i = 0; i < 330; i++) {
        const x = rand() * 415,
          y = 741 + x * 0.42 + rand() * 161 - 65;
        oval(
          ["#112945", "#0a4a54", "#196359", "#3e9876"][i % 4],
          x,
          y,
          rand() * 32 + 12,
          rand() * 9 + 3,
          rand() * 3,
        );
      }
      for (let i = 0; i < 7; i++)
        flowers(
          i * 53,
          710 + i * 29 + rand() * 34,
          rand() * 41 + 37,
          dalat
            ? ["#7984ec", "#a68ff5", "#ebc8ff", "#5963bc"]
            : ["#f24372", "#fe96ab", "#f8ceda", "#bd3376"],
        );
      if (quay || dragon) {
        path("#2b1735", "M0 330 Q26 106 275 9 Q81 52 0 198Z");
        for (let i = 0; i < 10; i++)
          flowers(i * 35, 114 - i * 14 + rand() * 36, 40 + rand() * 44, [
            "#e84575",
            "#ff9ea8",
            "#fcd1bf",
            "#ae2a69",
          ]);
      }
      c.restore();
    }
  }
  function lantern(x, y, r) {
    at(x, y, r, () => {
      glow("#ff641ac4", 0, 0, 78);
      box("#ed8316", -1, 19, 2, 22);
      box("#f03729", -3, 37, 6, 9);
      oval(
        gradient(
          -25,
          50,
          "#bf1630",
          "#ff7931",
          "#ffe67c",
          "#ee4221",
          "#9e132b",
        ),
        0,
        0,
        21,
        25,
      );
      for (let j = -2; j <= 2; j++)
        path("#a82a235e", "M0 -25Q" + j * 18 + " 0 0 25", 1.4);
      for (const v of [-26, 22]) box("#4b1c2e", -10, v, 20, 5);
    });
  }
  const motes = Array.from({ length: 155 }, () => [
    rand() * W,
    rand() * H,
    rand(),
    rand() * tau,
  ]);
  const ripples = Array.from({ length: 1400 }, () => [
    rand() * W,
    rand() * 412,
    rand() * tau,
  ]);
  const grains = Array.from({ length: 13000 }, () => [rand() * W, rand() * H]);
  for (const [x, y] of grains) oval("#fffbe92a", x, y, 0.65);
  return (t) => {
    c = movie;
    const a = (t * tau) / 12;
    c.drawImage(sky.canvas, 0, 0, W, H);
    if (water) {
      for (const [x, y, r] of lights)
        glow(
          "#ff9a32" + (83 + Math.floor(sin(3 * a + x) * 15)).toString(16),
          x,
          y,
          r * 1.4,
        );
      for (const [x, y, p] of ripples) {
        const k = (1 + sin(p + 4 * a + y * 0.04)) * 0.5;
        oval(
          x % 110 < 52 ? "#ffd079ab" : "#8ca9ff8c",
          x + 13 * cos(p + 2 * a),
          482 + y,
          k * k * (3 + y * 0.042),
          k * 0.94,
        );
      }
    }
    if (quay) {
      for (const [u, v, s] of [
        [193, 635, 0.9],
        [1226, 589, 0.69],
        [1488, 738, 1.1],
      ])
        at(u + 62 * sin(a + u), v + 4 * cos(a * 4 + u), s, () => {
          oval("#ffab4d66", 0, 8, 86, 4);
          path("#321836", "M-96 -26Q-6 -5 99 -36L66 0H-65Z");
          path("#ffb034", "M-96 -26Q-6 -5 99 -36", 3);
          for (const j of [-1, 1]) line("#4c1d27", j * 45, -14, j * 45, -93, 4);
          path("#522346", "M-60 -87 Q0 -120 60 -87L63 -79H-63Z");
          lantern(-40, -60, 0.75);
          lantern(40, -60, 0.75);
          lantern(0, -54, 0.91);
        });
    }
    if (dragon)
      for (const [x, y, s] of falls) {
        at(x, y, s, () => {
          box(
            gradient(0, 365, "#ffffff", "#84f4ff", "#b0eaff00"),
            -16,
            0,
            32,
            365,
          );
          for (let j = 0; j < 36; j++) {
            const t = (j * 0.618 + (a * 3) / tau) % 1;
            c.globalAlpha = Math.min(1, t * 12, (1 - t) * 8);
            oval(
              "#ffffffaa",
              sin(j * 43) * 14,
              5 + 350 * t * t,
              1.4,
              2 + 18 * t,
            );
          }
          c.globalAlpha = 1;
          for (let j = 0; j < 16; j++)
            oval("#f8ffff88", sin(j) * 34, 312 + 18 * sin(j + 3 * a), 22, 12);
        });
      }
    if (space || dalat) {
      for (let j = 0; j < 5; j++) {
        const k = (t / 12 + j / 5) % 1;
        if (k > 0.14) continue;
        c.globalAlpha = Math.min(1, k * 55, (0.14 - k) * 55);
        const x = [600, 1532, 928, 445, 1480][j] - k * 4000,
          y = [-44, 299, -120, 330, -46][j] + k * 2300;
        const g = c.createLinearGradient(x, y, x + 215, y - 124);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(1, "#89bcff00");
        line(g, x, y, x + 215, y - 124, 3);
        glow("#96deff", x, y, 18);
        star(x, y, 8, "white");
        c.globalAlpha = 1;
      }
    }
    c.drawImage(foreground.canvas, 0, 0, W, H);
    if (quay) {
      for (let i = 0; i < 2; i++) {
        const y = (x) =>
          38 + i * 60 + 123 * sin(x * 0.005 + i * 0.8) + 9 * sin(a + x * 0.005);
        for (let x = 0; x < W; x += 6)
          line("#261833", x, y(x), x + 6, y(x + 6), 2);
        for (let x = 26 + i * 32; x < W; x += 104 - i * 26)
          lantern(x, y(x) + 22, 1.19 - 0.48 * i);
      }
    }
    for (const [x, y, k, p] of motes) {
      const pulse = (1 + sin(p + a * 3)) * 0.5;
      if (space) {
        glow("#7ab2ffae", x, y, pulse * 15 + 0.1);
        star(x, y, pulse * (k * 8 + 2) + 0.1, "#fff");
      } else if (dragon || quay) {
        const v = ((y + t * 80) % 960) - 30;
        oval(
          "#ffa4ad",
          x + 84 * sin(a + p),
          v,
          2 + k * 5,
          1 + Math.abs(2 * sin(a * 5 + p)),
          a * 3 + p,
        );
      } else {
        const u = x + 42 * cos(a + p),
          v = y + 22 * sin(2 * a + p);
        glow("#ffb521ab", u, v, 16 * pulse + 0.1);
        oval("#fff7a6", u, v, 2.3 * pulse + 0.2);
      }
    }
    return movie.canvas.toDataURL("image/jpeg", 0.97).split(",")[1];
  };
};
