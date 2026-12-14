"use client";
import { useSearchParams } from "next/navigation";
import { dailyPrize, monthlyPrize, goals, redeemBlueprint } from "../../domain/goals";
import { available, beaten, rivals, rivalBest, rivalVehicle } from "../../domain/career";
import { raceDistanceLabels } from "../../domain/racing/distances";
import { resolveDifficulty } from "../../domain/ai/difficulty";
import { useState } from "react";
import Link from "next/link";
import { Bay } from "./Bay";
import { active } from "../../domain/workshop";
import { appearance } from "../../domain/store";
import { rating } from "../../domain/performance";
import { cups, cupById, advanceCup, qualifies, rounds } from "../../domain/cup";
import { vehicleRegistry as registry } from "../../domain/vehicles/catalog";
import { useGameRuntime } from "../GameProvider";
import { usePlayerProfile } from "../profile/usePlayerProfile";
import { useProfileSession } from "../save/SaveProvider";
import { enterCup, cupOpponentPool } from "../../application/bracket";
import { Money, Pager, PixelDialog, Tabs } from "../ui/Pixel";

export function Events() {
  const player = usePlayerProfile(),
    session = useProfileSession(),
    runtime = useGameRuntime();
  const p = player?.progression,
    b = p?.bracket,
    car = active(p, runtime.getSnapshot().selectedVehicleId);
  const section = useSearchParams().get("section"),
    career = section === "rivals";
  const next = p ? rivals.findIndex((r) => !beaten(p, r)) : 0;
  const [index, choose] = useState(career && next > 0 ? next : 0),
    [busy, lock] = useState(false),
    [error, fail] = useState(""),
    [confirm, ask] = useState(false);
  const [tab, setTab] = useState<"Cups" | "Rivals" | "Goals" | "History">(
    career ? "Rivals" : section === "history" ? "History" : "Cups",
  );
  const g = p && goals(p, new Date());
  const rival = rivals[index % rivals.length],
    done = p && beaten(p, rival),
    best = p && rivalBest(p, rival);
  const cup = b ? cupById(b.cup) : cups[index % cups.length],
    history = p?.cupHistory ?? [],
    entry = history[index % history.length];
  const id = car?.configuration.vehicleId ?? runtime.getSnapshot().selectedVehicleId;
  if (id === null) throw new Error("No selected vehicle");
  const pi = rating(id, p);
  const valid = !!car && qualifies(cup, id, p) && cupOpponentPool(cup).length > 0;
  const rivalModel = rivalVehicle(rival);
  async function enter() {
    if (!p || busy) return;
    lock(true);
    try {
      if (b) {
        runtime.updateGarage(advanceCup(p, false));
        return;
      }
      const key = crypto.randomUUID(),
        seed = crypto.getRandomValues(new Uint32Array(1))[0];
      await session.transact({ id: key, reference: cup.id, kind: "service", amount: cup.fee }, (garage) =>
        enterCup(garage, cup, key, seed),
      );
      choose(0);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      lock(false);
      ask(false);
    }
  }
  return (
    <main id="main-content" className="game-screen shop-floor">
      <Bay id={id} look={appearance(car)}>
        <div className="nameplate">
          <small>
            {pi.grade} {pi.points} · {b ? "LOCKED" : car ? "OWNED" : "TEST CAR"}
          </small>
          <h2>{registry.getVehicle(id).name}</h2>
        </div>
      </Bay>
      <section className="panel fitting events">
        {b ? (
          <>
            <small>8 CAR KNOCKOUT · {rounds[b.round]}</small>
            <h2>{cup.name}</h2>
            <div className="bracket">
              {b.opponents.map((o, i) => (
                <div key={o.seed} aria-current={i === b.round}>
                  <span>
                    {i < b.round ? "✓ " : i === b.round ? "▶ " : ""}
                    {rounds[i]}
                  </span>{" "}
                  <strong>{registry.getVehicle(o.vehicle).name}</strong>
                </div>
              ))}
            </div>
            <Link href="/play?mode=cup" className="button primary" onClick={() => runtime.reset()}>
              Race · {rounds[b.round]}
            </Link>
            <Link href="/garage?tab=appearance" className="button">Appearance · Mechanics locked</Link>
            <button onClick={() => ask(true)}>Forfeit</button>
          </>
        ) : (
          <>
            <Tabs
              label="Events"
              items={["Cups", "Rivals", "Goals", "History"] as const}
              active={tab}
              select={(v) => {
                setTab(v);
                choose(0);
              }}
            />
            {tab === "Goals" ? (
              p && g ? (
                <>
                  <small>
                    Today +{dailyPrize} cr · {g.dailyDone ? "Done" : g.dailyLabel}
                  </small>
                  <small>
                    Month +{monthlyPrize} cr · {g.monthlyDone ? "Done" : g.wins + "/3 wins"}
                  </small>
                  <strong>
                    Collection · {g.collection}/{g.target}
                  </strong>
                  {!g.blueprintAvailable ? (
                    <small>{g.blueprint && !p.unlocks.includes("claimed-arc") ? "Legacy blueprint retained · Reward unavailable" : "Vehicle blueprint rewards unavailable"}</small>
                  ) : g.owned ? (
                    <span>Arc RS · Owned</span>
                  ) : g.blueprint && !p.unlocks.includes("claimed-arc") ? (
                    <button className="primary" onClick={() => runtime.updateGarage(redeemBlueprint(p))}>
                      Claim Arc RS
                    </button>
                  ) : (
                    <small>Arc RS blueprint · {Math.min(3, player!.stats.wins)}/3 wins</small>
                  )}
                  <Link className="button" href="/play?mode=quick" onClick={() => runtime.reset()}>
                    Quick race
                  </Link>
                </>
              ) : (
                <Link className="button" href="/profile">
                  Create profile
                </Link>
              )
            ) : tab === "Rivals" ? (
              <>
                <Pager index={index} count={rivals.length} label="rival" change={choose}>
                  <h3>{rival.name}</h3>
                </Pager>
                <small>
                  {rival.role} · {resolveDifficulty(rival.difficulty).name}
                </small>
                <strong>
                  {rivalModel ? registry.getVehicle(rivalModel).name : "No released rival"} · {raceDistanceLabels[rival.distance]}
                </strong>
                <small>
                  {done ? (best ? "Best " + best : "Defeated") : "First win +" + rival.bonus + " cr"}
                </small>
                {!p ? (
                  <Link className="button" href="/profile">
                    Create profile
                  </Link>
                ) : available(p, rival) ? (
                  <Link
                    href={"/play?boss=" + rival.id}
                    className="button primary"
                    onClick={() => runtime.reset()}
                  >
                    {done ? "Rematch" : "Challenge"}
                  </Link>
                ) : (
                  <span>{!rivalModel || !car ? "No eligible vehicle" : rival.difficulty > 1 ? "Beat " + rivals[rival.difficulty - 2].name + " first" : "Rival unavailable"}</span>
                )}
              </>
            ) : tab === "History" ? (
              entry ? (
                <>
                  <Pager index={index} count={history.length} label="result" change={choose}>
                    <h3>{cupById(entry.cup).name}</h3>
                  </Pager>
                  <strong>{entry.wins === 3 ? "Champion" : entry.wins + " of 3 won"}</strong>
                </>
              ) : (
                <p>Finish a cup to record a result.</p>
              )
            ) : (
              <>
                <Pager label="cup" index={index} count={cups.length} change={choose}>
                  <h3>{cup.name}</h3>
                </Pager>
                <small>8 cars · ¼ mile · {cup.rule}</small>
                <div className="row">
                  <span>
                    Fee <Money credits={cup.fee} />
                  </span>
                  <span>
                    Prize <Money credits={cup.prize} />
                  </span>
                </div>
                {!car ? (
                  <Link href={player ? "/shop?tab=cars" : "/profile"} className="button">
                    {player ? "Buy a car" : "Create profile"}
                  </Link>
                ) : (
                  <button
                    className="primary"
                    disabled={!valid || player!.credits < cup.fee}
                    onClick={() => ask(true)}
                  >
                    {!valid
                      ? "Ineligible build"
                      : player!.credits < cup.fee
                        ? "Insufficient credits"
                        : "Enter cup"}
                  </button>
                )}
              </>
            )}
          </>
        )}
      </section>
      <nav className="work-links">
        <Link className="button" href={b ? "/" : "/garage"}>
          {b ? "Menu" : "Garage"}
        </Link>
        <Link className="button" href="/profile?tab=career">
          Records
        </Link>
      </nav>
      {confirm && (
        <PixelDialog close={() => ask(false)} title={cup.name}>
          <p>
            {b
              ? "Leave this bracket and lose the fee?"
              : "Lock the active car for three rounds. No refund on loss or forfeit."}
          </p>
          <button disabled={busy} onClick={() => void enter()}>
            {b ? "Confirm forfeit" : "Pay " + cup.fee + " credits"}
          </button>
        </PixelDialog>
      )}
      {error && (
        <PixelDialog title="Entry" close={() => fail("")}>
          <p>{error}</p>
        </PixelDialog>
      )}
    </main>
  );
}
