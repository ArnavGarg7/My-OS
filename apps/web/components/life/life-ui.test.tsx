import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  computeReadiness,
  defaultInputs,
  makeAppointment,
  makeInjury,
  makeMedication,
  makeRoutine,
  makeSupplement,
  makeVision,
  makeWorkout,
  type StreakInfo,
} from "@myos/core/life";
import { HabitEditor } from "./HabitEditor";
import { DayStrip, HabitProgress } from "./HabitWeek";
import { RoutineBuilder } from "./RoutineBuilder";
import { RoutineTimeline } from "./RoutineTimeline";
import { MedicationTracker } from "./MedicationTracker";
import { SupplementTracker } from "./SupplementTracker";
import { WorkoutPrograms } from "./WorkoutPrograms";
import { ExerciseLibrary } from "./ExerciseLibrary";
import { BodyComposition } from "./BodyComposition";
import { InjuryLog } from "./InjuryLog";
import { DoctorAppointments } from "./DoctorAppointments";
import { PersonalGrowth } from "./PersonalGrowth";
import {
  INJURY_STATUS_LABEL,
  RECOMMENDATION_LABEL,
  ROUTINE_TYPE_LABEL,
  MEDICATION_FREQUENCY_LABEL,
} from "./life-icons";

const streak = (over: Partial<StreakInfo> = {}): StreakInfo & { habitId: string } => ({
  habitId: "habit-1",
  current: 5,
  longest: 12,
  consistency: 80,
  completionRate: 80,
  missedDays: 6,
  recoveryScore: 70,
  atRisk: false,
  ...over,
});

describe("life-icons", () => {
  it("labels routines, injuries, recommendations + frequencies", () => {
    expect(ROUTINE_TYPE_LABEL.morning).toBe("Morning");
    expect(INJURY_STATUS_LABEL.recovering).toBe("Recovering");
    expect(RECOMMENDATION_LABEL.rest).toBe("Rest");
    expect(MEDICATION_FREQUENCY_LABEL.twice_daily).toBe("Twice daily");
  });
});

describe("HabitEditor", () => {
  it("creates a habit with the chosen frequency", async () => {
    const onCreate = vi.fn();
    render(<HabitEditor onCreate={onCreate} />);
    await userEvent.type(screen.getByLabelText("Habit name"), "Cold shower");
    await userEvent.click(screen.getByRole("button", { name: "Once a week" }));
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(onCreate).toHaveBeenCalledWith({ name: "Cold shower", frequency: "weekly" });
  });

  it("can run on some days only", async () => {
    const onCreate = vi.fn();
    render(<HabitEditor onCreate={onCreate} />);
    await userEvent.type(screen.getByLabelText("Habit name"), "Gym");
    await userEvent.click(screen.getByRole("button", { name: "Some days" }));
    await userEvent.click(screen.getByRole("button", { name: "Sunday" }));
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(onCreate).toHaveBeenCalledWith({
      name: "Gym",
      frequency: "daily",
      daysOfWeek: [1, 3, 5, 0],
    });
  });

  it("does not suggest what is already on the list", () => {
    render(<HabitEditor onCreate={vi.fn()} existing={["Meditate"]} />);
    expect(screen.queryByRole("button", { name: /Meditate/ })).not.toBeInTheDocument();
  });

  it("ignores an empty name", async () => {
    const onCreate = vi.fn();
    render(<HabitEditor onCreate={onCreate} />);
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(onCreate).not.toHaveBeenCalled();
  });

  it("adds a seeded suggestion in one tap with its default frequency", async () => {
    const onCreate = vi.fn();
    render(<HabitEditor onCreate={onCreate} />);
    await userEvent.click(screen.getByRole("button", { name: /Meditate/ }));
    expect(onCreate).toHaveBeenCalledWith({ name: "Meditate", frequency: "daily" });
  });
});

describe("DayStrip + HabitProgress", () => {
  const days = Array.from({ length: 7 }, (_, i) => `2026-12-${18 + i}`);
  const none = days.map(() => false);
  const all = days.map(() => true);
  const week = {
    days,
    habits: [
      { id: "habit-1", name: "Meditate", done: [...none.slice(1), true], due: all },
      { id: "habit-2", name: "Read", done: none, due: all },
    ],
  };

  it("says how much of each day is done and picks a day", async () => {
    const onSelect = vi.fn();
    render(<DayStrip week={week} selected="2026-12-24" onSelect={onSelect} />);
    expect(screen.getByRole("button", { name: /24.*1 of 2 done/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.click(screen.getByRole("button", { name: /23.*0 of 2 done/ }));
    expect(onSelect).toHaveBeenCalledWith("2026-12-23");
  });

  it("shows the week and the current run of each habit", () => {
    render(<HabitProgress week={week} streaks={[streak()]} />);
    expect(screen.getByText("1 day this week")).toBeInTheDocument();
    expect(screen.getByLabelText("5 in a row")).toBeInTheDocument();
    expect(screen.getByText("Not yet this week")).toBeInTheDocument();
  });
});

describe("RoutineBuilder + RoutineTimeline", () => {
  it("builds a routine with steps", async () => {
    const onCreate = vi.fn();
    render(<RoutineBuilder onCreate={onCreate} />);
    await userEvent.type(screen.getByLabelText("Routine name"), "Evening");
    await userEvent.type(screen.getByLabelText("Step title"), "Read");
    await userEvent.click(screen.getByRole("button", { name: /Step/ }));
    await userEvent.click(screen.getByRole("button", { name: /Create routine/ }));
    expect(onCreate).toHaveBeenCalledWith({
      name: "Evening",
      steps: [{ title: "Read", durationMinutes: 10 }],
    });
  });

  it("is done when its last step is ticked", async () => {
    const onComplete = vi.fn();
    const routine = makeRoutine();
    render(<RoutineTimeline routines={[routine]} onComplete={onComplete} onDelete={vi.fn()} />);
    expect(screen.getByText(/25 min/)).toBeInTheDocument();
    for (const [i, step] of routine.steps.entries()) {
      expect(onComplete).toHaveBeenCalledTimes(0);
      await userEvent.click(screen.getByText(step.title));
      if (i === routine.steps.length - 1) expect(onComplete).toHaveBeenCalledWith("routine-1");
    }
  });

  it("stays done for the day and asks before deleting", async () => {
    const onDelete = vi.fn();
    render(
      <RoutineTimeline
        routines={[{ ...makeRoutine(), doneToday: true }]}
        onComplete={vi.fn()}
        onDelete={onDelete}
      />,
    );
    expect(screen.getByText("Done today")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Delete Morning/ }));
    expect(onDelete).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onDelete).toHaveBeenCalledWith("routine-1");
  });
});

describe("MedicationTracker + SupplementTracker", () => {
  it("adds + logs a medication", async () => {
    const onAdd = vi.fn();
    const onLog = vi.fn();
    render(<MedicationTracker medications={[makeMedication()]} onAdd={onAdd} onLog={onLog} />);
    expect(screen.getByText("Vitamin D")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Log dose/ }));
    expect(onLog).toHaveBeenCalledWith("med-1");
    await userEvent.type(screen.getByLabelText("Medication name"), "Omega 3");
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(onAdd).toHaveBeenCalledWith({ name: "Omega 3" });
  });

  it("lists supplements", () => {
    render(<SupplementTracker supplements={[makeSupplement()]} onAdd={vi.fn()} />);
    expect(screen.getByText("Creatine")).toBeInTheDocument();
  });
});

describe("WorkoutPrograms + ExerciseLibrary", () => {
  it("shows weekly load + logs a workout", async () => {
    const onLog = vi.fn();
    render(<WorkoutPrograms workouts={[makeWorkout()]} onLog={onLog} />);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onLog).toHaveBeenCalled();
  });

  it("derives PRs from sessions", () => {
    render(<ExerciseLibrary workouts={[makeWorkout()]} />);
    expect(screen.getByText("100 kg")).toBeInTheDocument();
  });

  it("shows an empty PR library", () => {
    render(<ExerciseLibrary workouts={[]} />);
    expect(screen.getByText("No exercises yet")).toBeInTheDocument();
  });
});

describe("BodyComposition + InjuryLog + DoctorAppointments", () => {
  it("logs a body measurement", async () => {
    const onLog = vi.fn();
    render(<BodyComposition body={[]} onLog={onLog} />);
    await userEvent.type(screen.getByLabelText("Weight"), "75");
    await userEvent.click(screen.getByRole("button", { name: "Log" }));
    expect(onLog).toHaveBeenCalledWith({ weightKg: 75 });
  });

  it("lists injuries with status", () => {
    render(<InjuryLog injuries={[makeInjury()]} onAdd={vi.fn()} />);
    expect(screen.getByText("Sprained ankle")).toBeInTheDocument();
    expect(screen.getByText("Recovering")).toBeInTheDocument();
  });

  it("lists + completes appointments", async () => {
    const onComplete = vi.fn();
    render(
      <DoctorAppointments
        appointments={[makeAppointment()]}
        onAdd={vi.fn()}
        onComplete={onComplete}
      />,
    );
    expect(screen.getByText("Annual physical")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Done/ }));
    expect(onComplete).toHaveBeenCalledWith("appt-1");
  });
});

describe("PersonalGrowth", () => {
  it("adds a vision statement with a life area", async () => {
    const onAddVision = vi.fn();
    render(
      <PersonalGrowth vision={[]} reviews={[]} onAddVision={onAddVision} onStartReview={vi.fn()} />,
    );
    await userEvent.type(screen.getByLabelText("Vision statement"), "I train daily.");
    await userEvent.click(screen.getByRole("radio", { name: "Career" }));
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(onAddVision).toHaveBeenCalledWith({
      category: "career",
      statement: "I train daily.",
      isIdentity: true,
    });
  });

  it("lists vision items + identity badge", () => {
    render(
      <PersonalGrowth
        vision={[makeVision()]}
        reviews={[]}
        onAddVision={vi.fn()}
        onStartReview={vi.fn()}
      />,
    );
    expect(screen.getByText("Identity")).toBeInTheDocument();
  });

  it("starts a period review", async () => {
    const onStartReview = vi.fn();
    render(
      <PersonalGrowth
        vision={[]}
        reviews={[]}
        onAddVision={vi.fn()}
        onStartReview={onStartReview}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "weekly" }));
    expect(onStartReview).toHaveBeenCalledWith({ frequency: "weekly" });
  });
});

describe("readiness rendering contract", () => {
  it("produces recommendation labels the dashboard can render", () => {
    const r = computeReadiness(defaultInputs());
    expect(RECOMMENDATION_LABEL[r.trainingRecommendation]).toBeTruthy();
    expect(RECOMMENDATION_LABEL[r.workRecommendation]).toBeTruthy();
    expect(RECOMMENDATION_LABEL[r.studyRecommendation]).toBeTruthy();
  });
});
