import { useEffect, useState } from "react";
import { loadAssets } from "./game/assets";
import { BATTLES, newProfile, xpNeed, type BattleResult, type HeroId, type Profile } from "./game/data";
import { sfx } from "./game/sfx";
import GameView from "./components/GameView";
import { Defeat, Loading, Result, Select, Title, type ResultInfo } from "./components/screens";
import { RotateGate } from "./components/Stage";

type Screen = "loading" | "title" | "select" | "battle" | "result" | "final" | "defeat";

function applyXp(p: Profile, xp: number): { profile: Profile; levels: number } {
  let { level, xp: cur, points } = p;
  cur += xp;
  let levels = 0;
  while (cur >= xpNeed(level)) {
    cur -= xpNeed(level);
    level++;
    points += 2;
    levels++;
  }
  return { profile: { ...p, level, xp: cur, points }, levels };
}

const BEST_KEY = "arcana-blossom-best";

export default function App() {
  return (
    <>
      <Game_ />
      <RotateGate />
    </>
  );
}

function Game_() {
  const [screen, setScreen] = useState<Screen>("loading");
  const [progress, setProgress] = useState(0);
  const [profile, setProfile] = useState<Profile>(newProfile("sakura"));
  const [info, setInfo] = useState<ResultInfo | null>(null);
  const [run, setRun] = useState(0);
  const [best, setBest] = useState(() => Number(localStorage.getItem(BEST_KEY) || 0));

  useEffect(() => {
    loadAssets(setProgress)
      .then(() => setScreen("title"))
      .catch((e) => console.error(e));
  }, []);

  const startBattle = () => {
    setRun((r) => r + 1);
    setScreen("battle");
  };

  const onEnd = (r: BattleResult) => {
    const prevLevel = profile.level;
    const { profile: np, levels } = applyXp(profile, r.xp);
    if (r.win) {
      const next: Profile = { ...np, battle: profile.battle + 1, points: np.points + 1, score: np.score + r.score };
      setProfile(next);
      setInfo({ r, levels, prevLevel });
      if (levels > 0) sfx("levelup");
      if (next.score > best) {
        setBest(next.score);
        localStorage.setItem(BEST_KEY, String(next.score));
      }
      setScreen(next.battle >= BATTLES.length ? "final" : "result");
    } else {
      setProfile(np);
      setInfo({ r, levels, prevLevel });
      setScreen("defeat");
    }
  };

  if (screen === "loading") return <Loading p={progress} />;
  if (screen === "title") return <Title best={best} onStart={() => setScreen("select")} />;
  if (screen === "select")
    return (
      <Select
        onBack={() => setScreen("title")}
        onPick={(h: HeroId) => {
          setProfile({ ...newProfile(h), battle: Number(new URLSearchParams(location.search).get("battle") || 0) });
          startBattle();
        }}
      />
    );
  if (screen === "battle") return <GameView key={run} profile={profile} battleIndex={profile.battle} onEnd={onEnd} onQuit={() => setScreen("title")} />;
  if ((screen === "result" || screen === "final") && info)
    return <Result info={info} profile={profile} onChange={setProfile} final={screen === "final"} onNext={startBattle} onTitle={() => setScreen("title")} />;
  if (screen === "defeat" && info) return <Defeat info={info} profile={profile} onChange={setProfile} onRetry={startBattle} onTitle={() => setScreen("title")} />;
  return null;
}
