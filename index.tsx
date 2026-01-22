import React, { useState, useEffect, useRef } from "react";
import { render, Box, Text, useInput, measureElement, useStdout } from "ink";
import { Database } from "bun:sqlite";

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
        id INTEGER PRIMARY KEY AUTOINCREMENT,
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

type ModalProps = {
  onClose: () => void;
  onDelete: () => void;
};
const DeleteModal = ({ onDelete, onClose }: ModalProps) => {
  const [selected, setSelected] = React.useState(0);

  useInput((key, k) => {
    if (key == "j") {
      setSelected((prev) => (prev ? 1 : 0));
    }
    if (k.return) {
      if (!selected) {
        onDelete();
      }
      onClose();
    }
  });

  return (
    <Box
      position="absolute"
      width={"100%"}
      height={"100%"}
      justifyContent="center"
      alignItems="center"
    >
      <Box
        borderStyle="round"
        flexDirection="column"
        alignItems="center"
        backgroundColor={"transparent"}
        padding={1}
        gap={1}
      >
        <Text underline>Are you sure to delete this time ?</Text>
        <Box gap={2}>
          <Box backgroundColor={"grey"}>
            <Text>Yes</Text>
          </Box>
          <Box>
            <Text>No</Text>
          </Box>
        </Box>
      </Box>
    </Box>
  );
};

const App = () => {
  const { stdout } = useStdout();
  const [scramble, setScramble] = useState(getScramble());
  const [bestTime, setBestTime] = useState(initialData.bestTime);
  const [isOpen, setIsOpen] = useState(false);
  const [times, setTimes] = useState<number[]>(initialData.times);
  const [listHeight, setListHeight] = useState(10);

  const listRef = useRef(null);
  const [timer, setTimer] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [startTime, setStartTime] = useState(0);

  const visibleTimes = times.slice(0, listHeight);
  const [selected, setSelected] = useState<number | null>(null);

  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const stats: Record<string, string> = {
    avgOn5: times.length > 4 ? avg(times.slice(0, 5)).toFixed(3) : "N/A",
    avgOn12: times.length > 11 ? avg(times.slice(0, 12)).toFixed(3) : "N/A",
    avgOn20: times.length > 19 ? avg(times.slice(0, 20)).toFixed(3) : "N/A",
    avgOn30: times.length > 29 ? avg(times.slice(0, 30)).toFixed(3) : "N/A",
    avgOn50: times.length > 49 ? avg(times.slice(0, 50)).toFixed(3) : "N/A",
  };

  useInput((input) => {
    if (isOpen) return;
    if (isRunning) {
      setIsRunning(false);
      const currentTime = timer;
      setTimes((prev) => [currentTime, ...prev]);
      if (!bestTime || bestTime > currentTime) {
        setBestTime(currentTime);
      }
      insertTime(currentTime);
      setTimer(currentTime);
      setScramble(getScramble());
      return;
    }
    if (input === " ") {
      setStartTime(performance.now());
      setIsRunning((prev) => !prev);
    }
    if (input == "j") {
      setSelected((prev) =>
        prev != null ? (prev + 1 > times.length - 1 ? 0 : prev + 1) : 0,
      );
    }
    if (input == "k") {
      setSelected((prev) =>
        prev != null
          ? prev - 1 < 0
            ? times.length - 1
            : prev - 1
          : times.length - 1,
      );
    }
    if (input == "d" && selected != null) {
      setIsOpen(true);
    }
  });

  useEffect(() => {
    if (timeoutRef.current != null) {
      clearTimeout(timeoutRef.current);
    }

    const timeout = setTimeout(() => {
      setSelected(null);
    }, 2000);
    timeoutRef.current = timeout;
  }, [selected]);

  useEffect(() => {
    if (!isRunning) return;
    const id = setInterval(() => {
      isRunning &&
        setTimer(Number(((performance.now() - startTime) / 1000).toFixed(3)));
    }, 10);
    return () => clearInterval(id);
  }, [isRunning, startTime]);

  useEffect(() => {
    if (listRef.current) {
      const { height } = measureElement(listRef.current);
      setListHeight(height);
    }
  }, []);

  return (
    <Box flexDirection="column" height={stdout.rows}>
      <Box
        borderStyle="round"
        borderColor="#f472b6"
        alignItems="center"
        justifyContent="center"
      >
        <Text bold underline>
          Cubinator
        </Text>
      </Box>
      <Box flexGrow={1} flexDirection="row">
        <Box flexDirection="column" flexGrow={1}>
          <Box
            alignItems="center"
            justifyContent="center"
            borderStyle="round"
            borderColor="#38bdf8"
          >
            <Text color="#FFFFFF">{scramble.join(" ")}</Text>
          </Box>
          <Box
            flexGrow={1}
            borderStyle="round"
            borderColor={isRunning ? "#f87171" : "#4ade80"}
            minWidth={17}
            justifyContent="center"
            alignItems="center"
          >
            <Text bold color="#ffffff">
              {isRunning ? `${timer}s` : "Ready ?"}
            </Text>
          </Box>
        </Box>
        {visibleTimes.length > 0 && (
          <Box flexDirection="column" width={24}>
            <Box
              flexGrow={3}
              borderStyle="round"
              borderColor="#a78bfa"
              flexDirection="column"
              gap={1}
            >
              <Box justifyContent="center" alignItems="center">
                <Text bold underline color="#FFFFFF">
                  History
                </Text>
              </Box>
              <Box
                flexGrow={1}
                ref={listRef}
                flexDirection="column"
                paddingLeft={1}
              >
                {visibleTimes.map((t, i) => (
                  <Text
                    key={i}
                    backgroundColor={
                      selected != null && selected == i ? "#333333" : undefined
                    }
                    color={"#ffffff"}
                  >
                    {t}s
                  </Text>
                ))}
              </Box>
            </Box>
            <Box
              borderStyle="round"
              gap={1}
              borderColor="#60a5fa"
              flexDirection="column"
            >
              <Box justifyContent="center" alignItems="center">
                <Text bold underline color="#FFFFFF">
                  Stats
                </Text>
              </Box>
              <Box paddingLeft={1} flexDirection="column">
                {Object.entries(stats).map(([k, v]) => (
                  <Text key={k} color="#ffffff">
                    {k} : {v}s
                  </Text>
                ))}
              </Box>
            </Box>
            <Box
              borderStyle="round"
              gap={1}
              borderColor="#fbbf24"
              flexDirection="column"
              paddingLeft={1}
            >
              <Box alignItems="center" justifyContent="center">
                <Text bold underline color="#ffffff">
                  Best
                </Text>
              </Box>
              <Text color="#ffffff">
                {bestTime ? `${bestTime}s` : "Wait for it..."}
              </Text>
            </Box>
            <Box
              borderStyle="round"
              gap={1}
              borderColor="#fbbf24"
              flexDirection="column"
              paddingLeft={1}
            >
              <Box alignItems="center" justifyContent="center">
                <Text bold underline color="#ffffff">
                  Last
                </Text>
              </Box>
              <Text color="#ffffff">{times[times.length - 1]}s</Text>
            </Box>
          </Box>
        )}
      </Box>
      {isOpen && (
        <DeleteModal onDelete={() => {}} onClose={() => setIsOpen(false)} />
      )}
    </Box>
  );
};

render(React.createElement(App));
