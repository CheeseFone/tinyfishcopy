export interface Step {
  step: number;
  title: string;
  description: string;
  status: "running" | "complete" | "error";
  data?: unknown;
}

export interface Finding {
  email: string;
  name?: string;
  title?: string;
  confidence: number;
  source: string;
  context?: string;
}

export interface Result {
  findings: Finding[];
  query: string;
  totalSteps: number;
  reasoning: string[];
}

export type JobStatus = "pending" | "running" | "complete" | "error";

export interface QueueJob {
  id: string;
  query: string;
  status: JobStatus;
  steps: Step[];
  findings: Finding[];
  result: Result | null;
  error: string | null;
  createdAt: number;
}

export interface QueueState {
  jobs: QueueJob[];
  selectedJobId: string | null;
}

export type QueueAction =
  | { type: "__HYDRATE__"; state: QueueState }
  | { type: "ADD_JOBS"; queries: string[] }
  | { type: "REMOVE_JOB"; id: string }
  | { type: "SELECT_JOB"; id: string | null }
  | { type: "START_JOB"; id: string }
  | { type: "ADD_STEP"; id: string; step: Step }
  | { type: "ADD_FINDING"; id: string; finding: Finding }
  | { type: "COMPLETE_JOB"; id: string; result: Result }
  | { type: "ERROR_JOB"; id: string; error: string }
  | { type: "CLEAR_COMPLETED" };

function updateJob(state: QueueState, id: string, updater: (job: QueueJob) => QueueJob): QueueState {
  return { ...state, jobs: state.jobs.map((j) => (j.id === id ? updater(j) : j)) };
}

export function queueReducer(state: QueueState, action: QueueAction): QueueState {
  switch (action.type) {
    case "__HYDRATE__":
      return action.state;
    case "ADD_JOBS": {
      const newJobs: QueueJob[] = action.queries.map((query) => ({
        id: crypto.randomUUID(),
        query,
        status: "pending",
        steps: [],
        findings: [],
        result: null,
        error: null,
        createdAt: Date.now(),
      }));
      const firstNewId = newJobs[0]?.id ?? state.selectedJobId;
      return {
        ...state,
        jobs: [...state.jobs, ...newJobs],
        selectedJobId: state.selectedJobId ?? firstNewId,
      };
    }
    case "REMOVE_JOB": {
      const filtered = state.jobs.filter((j) => j.id !== action.id);
      return {
        ...state,
        jobs: filtered,
        selectedJobId: state.selectedJobId === action.id
          ? (filtered[0]?.id ?? null)
          : state.selectedJobId,
      };
    }
    case "SELECT_JOB":
      return { ...state, selectedJobId: action.id };
    case "START_JOB":
      return updateJob(state, action.id, (j) => ({ ...j, status: "running" }));
    case "ADD_STEP":
      return updateJob(state, action.id, (j) => {
        const existing = j.steps.findIndex((s) => s.step === action.step.step);
        if (existing >= 0) {
          const updated = [...j.steps];
          updated[existing] = action.step;
          return { ...j, steps: updated };
        }
        return { ...j, steps: [...j.steps, action.step] };
      });
    case "ADD_FINDING":
      return updateJob(state, action.id, (j) => ({
        ...j,
        findings: [...j.findings, action.finding],
      }));
    case "COMPLETE_JOB":
      return updateJob(state, action.id, (j) => ({
        ...j,
        status: "complete",
        result: action.result,
        findings: action.result.findings,
      }));
    case "ERROR_JOB":
      return updateJob(state, action.id, (j) => ({
        ...j,
        status: "error",
        error: action.error,
      }));
    case "CLEAR_COMPLETED": {
      const filtered = state.jobs.filter((j) => j.status !== "complete");
      return {
        ...state,
        jobs: filtered,
        selectedJobId: filtered.some((j) => j.id === state.selectedJobId)
          ? state.selectedJobId
          : (filtered[0]?.id ?? null),
      };
    }
    default:
      return state;
  }
}

export const initialState: QueueState = {
  jobs: [],
  selectedJobId: null,
};
