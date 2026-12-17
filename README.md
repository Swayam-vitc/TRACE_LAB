# TraceLab

**TraceLab: An Interactive Environment for Program Execution Visualization and Conceptual Learning**

TraceLab helps beginners understand how C and Python programs execute step by step—making variables, arrays/lists, call stacks, program input (`stdin`), standard output, and compiler/runtime errors visible.

---

## Architecture

### Frontend (`frontend/`)
- **React 19 + TypeScript + Vite**
- **Monaco Editor** (`@monaco-editor/react`) with syntax highlighting, bracket pairing, folding, find, format, font sizing, word wrap, inline diagnostic markers, and active execution line tracking.
- **Supabase Auth & Profiles** (`@supabase/supabase-js`) for email/password sign-up, login, password reset, session persistence, theme preference sync, and profile editing.
- **Three Modes**:
  1. **C Visualizer** — real GCC/Clang compilation and instrumented execution tracing.
  2. **Python Visualizer** — real `sys.settrace` subprocess execution tracing.
  3. **LeetCode** — public profile verification, difficulty distribution, submission activity heatmap, topic breakdown, and badges (LeetCode code execution is intentionally deferred and marked *Coming soon*).

### Backend (`backend/`)
- **FastAPI** (`backend/app/main.py`)
  - `POST /execute` — validates code/stdin (`validators.py`), executes C (`c_engine.py`, `c_instrumenter.py`) or Python (`python_engine.py`), and normalizes error line/column diagnostics.
  - `POST /leetcode/verify` & `GET /leetcode/profile/{username}` — retrieves public LeetCode profile data through a swappable adapter (`leetcode_service.py`).

---

## Local Setup

### 1. Supabase Setup
1. Create or open your Supabase project.
2. Open the **SQL Editor** in the Supabase dashboard and run [`supabase/migrations/001_profiles.sql`](supabase/migrations/001_profiles.sql).
   - This creates `public.profiles` (linked 1:1 with `auth.users`), Row-Level Security policies so users can only read/insert/update their own row, an `updated_at` trigger, and an `on_auth_user_created` trigger.
3. Configure `frontend/.env` (see `.env.example`):
   ```env
   VITE_API_URL=http://localhost:8000
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```

### 2. Run the Backend
```bash
./start_backend.sh
# Or manually:
cd backend
python3.13 -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
Requires Python 3.13 with `fastapi`, `uvicorn`, `pydantic` and GCC or Clang on `PATH` for C execution.

### 3. Run the Frontend
```bash
./start_frontend.sh
# Or manually:
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

---

## How Tracing Works

- **Python (`backend/app/python_engine.py`)**: Runs user code inside an isolated subprocess with `sys.settrace`. Captures `line`, `call`, `return`, and `exception` events, local variable snapshots, list/tuple elements, call stack frames, and `stdout`/`stderr` up to 500 steps.
- **C (`backend/app/c_engine.py`, `backend/app/c_instrumenter.py`)**: First compiles the unmodified source with GCC/Clang to capture real compiler diagnostics, runs the compiled binary with `stdin` to capture exact `stdout`/`stderr`/exit code, then compiles and runs an instrumented copy to emit JSONL line, variable, and call-stack events.

---

## LeetCode Verification & Known Limitations

- **Public Data Only**: TraceLab never asks for, collects, or stores LeetCode passwords or cookies. Verification queries LeetCode's public GraphQL endpoint (`https://leetcode.com/graphql`) via `LiveLeetCodeAdapter`.
- **External-Data Limitations**:
  - LeetCode's public GraphQL endpoint is unofficial and may rate-limit (`HTTP 429`) or block automated requests (`HTTP 403`). When this occurs, TraceLab reports an honest `rate_limited` or `network_error` state with a Retry action—it never fabricates statistics.
  - Private or omitted fields (such as submission calendars or badges) display an explicit *Data unavailable* or empty state.
  - For offline development testing, setting `TRACELAB_LEETCODE_MOCK=true` in the backend environment enables a clearly labeled `MockDevelopmentLeetCodeAdapter` (*Development Fixture* badge in the UI).
- **Deferred Feature**: LeetCode problem code execution and solution visualization are out of scope for this release and are labeled **Coming soon**.
