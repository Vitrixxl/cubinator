import { render, useKeyboard } from "@opentui/solid";
import { Database } from "bun:sqlite";

import { createEffect, createSignal, For, onCleanup, Show } from "solid-js";

const moves = {
  U: ["U", "U2", "U'"],
  B: ["B", "B2", "B'"],
  D: ["D", "D2", "D'"],
  R: ["R", "R2", "R'"],
  L: ["L", "L2", "L'"],
  F: ["F", "F2", "F'"],
};

const db = new Database("./db.sqlite");

const initDb = () => {
  db.run(`
      CREATE TABLE IF NOT EXISTS TIMES (
        time REAL,
        createdAt INT
      );
      CREATE INDEX IF NOT EXISTS idx_time ON TIMES(time);
`);
};

initDb();

const avg = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length || 0;

const getInitialData = () => {
  const query = db.query("SELECT time from times order by createdAt asc;");
  const data = query.all() as { time: number }[];

  let bestTime = Infinity;
  const times = data.map((d) => {
    if (d.time < bestTime) bestTime = d.time;
    return d.time;
  });

  return {
    bestTime,
    times,
  };
};

const insertTime = (time: number) => {
  const query = db.query("INSERT INTO times (time,createdAt) values (?,?);");
  query.run(time, performance.now());
};

const getNextMove = (lastMove: string | null) => {
  const availableMoves: string[] = [];
  Object.entries(moves).forEach(([k, v]) => {
    if (lastMove && k == lastMove[0]) {
      return;
    }
    availableMoves.push(...v);
  });
  return availableMoves[
    Math.floor(Math.random() * (availableMoves.length - 1))
  ];
};

const getScramble = () => {
  const scramble: string[] = [];

  for (let i = 0; i < 18; i++) {
    scramble.push(getNextMove(i == 0 ? null : scramble[i - 1]));
  }
  return scramble;
};

const initialData = getInitialData();
const App = () => {
  const [scramble, setScramble] = createSignal(getScramble());
  const [bestTime, setBestTime] = createSignal(initialData.bestTime);
  const [times, setTimes] = createSignal<number[]>(initialData.times);
  const [timer, setTimer] = createSignal(0);
  const [isRunning, setIsRunning] = createSignal(false);
  const [startTime, setStartTime] = createSignal(0);

  const stats = () => {
    const t = times();

    return {
      avgOn5: avg(t.slice(0, 5)).toFixed(3),
      avgOn12: avg(t.slice(0, 12)).toFixed(3),
    };
  };

  useKeyboard((key) => {
    if (key.name == "space") {
      if (isRunning()) {
        const currentTime = timer();
        setTimes((prev) => [...prev, currentTime]);
        const best = bestTime();
        if (!best || best > currentTime) {
          setBestTime(currentTime);
        }
        insertTime(currentTime);
        setTimer(0);
        setScramble(getScramble());
      } else {
        setStartTime(performance.now());
      }
      setIsRunning((prev) => !prev);
    }
  });

  createEffect(() => {
    if (!isRunning()) return;
    const id = setInterval(() => {
      setTimer(Number(((performance.now() - startTime()) / 1000).toFixed(3)));
    }, 10);
    onCleanup(() => clearInterval(id));
  });

  return (
    <box flexGrow={0} flexDirection="row">
      <box flexDirection="column" flexGrow={1}>
        <box
          alignItems="center"
          justifyContent="center"
          borderStyle="rounded"
          borderColor={"#38bdf8"}
        >
          <text>{scramble().join(" ")}</text>
        </box>
        <box
          flexGrow={1}
          borderStyle="rounded"
          borderColor={isRunning() ? "#f87171" : "#4ade80"}
          minWidth={17}
          justifyContent="center"
          alignItems="center"
        >
          <text flexGrow={0}>
            <strong>{timer()}</strong>
          </text>
        </box>
      </box>
      <Show when={times().length > 0}>
        <box flexDirection="column">
          <box
            width={24}
            borderStyle="rounded"
            borderColor="#a78bfa"
            height={"auto"}
            flexDirection="column"
            gap={1}
          >
            <text
              alignItems="center"
              justifyContent="center"
              marginLeft={"auto"}
              marginRight="auto"
            >
              <b>
                <u>History</u>
              </b>
            </text>
            <scrollbox height={25} focused={true}>
              <For each={times()}>
                {(t) => <text marginLeft={1}>{t.toFixed(3)}</text>}
              </For>
            </scrollbox>
          </box>
          <box
            width={24}
            borderStyle="rounded"
            height={"auto"}
            gap={1}
            borderColor="#60a5fa"
          >
            <text
              alignItems="center"
              justifyContent="center"
              marginLeft={"auto"}
              marginRight="auto"
            >
              <b>
                <u>Stats</u>
              </b>
            </text>
            <box paddingLeft={1}>
              <For each={Object.entries(stats())}>
                {([k, v]) => (
                  <text>
                    {k} : {v}
                  </text>
                )}
              </For>
            </box>
          </box>
          <box
            width={24}
            borderStyle="rounded"
            height={"auto"}
            gap={1}
            borderColor="#fbbf24"
          >
            <text
              alignItems="center"
              justifyContent="center"
              marginLeft={"auto"}
              marginRight="auto"
            >
              <b>
                <u>Best</u>
              </b>
            </text>
            <text marginLeft={1}>
              {bestTime() ? bestTime() : "Wait for it..."}
            </text>
          </box>
        </box>
      </Show>
    </box>
  );
};
render(() => <App />);
