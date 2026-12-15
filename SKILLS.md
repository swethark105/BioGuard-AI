# BioGuard AI Skills: How to Add a Feature

BioGuard AI is a QA portfolio project: a fictional lab app and the Playwright + TypeScript tests that prove it works. Every feature comes with tests, and every test is linked to a risk-ranked requirement. Follow these steps in order.

## 1. Plan before writing code

- Write the rule the feature must follow in one sentence, and how risky it is if it breaks: **High**, **Medium** or **Low**.
- Choose a short, new **test ID prefix** in capitals, such as `DATA`, `VOICE` or `AST`. Check it is not already used in `requirements/requirements.json`.
- List the test cases: the normal case, the exact boundaries (for example 0.80 and 0.79), bad input, and anything that must **not** happen.

## 2. Build the feature

- Put the feature in its own file in `app/` (or a folder like `app/assistant/`). It exports a handler `handleX(req, res, path, ...)` that returns `true` when it answered the request.
- Plug it in with **two lines** in `app/server.js`: an import next to the other handler imports, and `if(await handleX(req,res,path))return;` next to the other handler calls.
- Read request bodies with a **size limit**, and parse JSON **inside** a `try`: one bad request must never crash the server.
- Show user data with `textContent`, never `innerHTML`.
- Use **synthetic data only**. Never real people, real patient data or real passwords.
- Test-only switches (like the fake AI) must only work when `NODE_ENV` is not `production`.

## 3. Write the tests

- **Name every test with its ID first:** `test('DATA-001 what it checks', ...)`. The dashboard finds tests by this ID.
- **The file name decides where a test runs** (see `playwright.config.ts`):
  - `*-api.spec.ts` runs once, with no browser.
  - `*-ui.spec.ts` runs in Chromium, Firefox and WebKit.
- For a new page, add a **page object** in `pages/` (`pages/x.page.ts`) and a **fixture** in `fixtures/test-options.ts`, the same way as `uploadPage` and `voicePage`.
- Use role and label locators (`getByRole`, `getByLabel`), not CSS classes.
- Use `test.step('GIVEN ...')`, `WHEN` and `THEN` for tests that tell a story.
- Use a **table of cases** with a loop when many inputs follow the same steps.
- **Never use fixed waits** (`waitForTimeout`). Use `expect(...)` or `expect.poll(...)`, which wait by themselves.
- Give each test its **own data** (like the `testUser` fixture), so tests never depend on each other.
- Mock what a test cannot control: the microphone, the speaker, the network (`page.route`) or the AI model.

## 4. Link the tests to a requirement

1. Add **one line** at the end of `requirements/requirements.json`. Remember the **comma** after the line before it:

   ```json
   {"id":"REQ-014","title":"...","risk":"High","control":"... (illustrative)","testIds":["XYZ-001","XYZ-002"]}
   ```

2. Add the new prefix to the ID pattern in **both** of these files, or the dashboard will not show the tests:
   - `scripts/build-report.js`: `ID_PATTERN`
   - `ai/explain-failures.js`: the pattern in `collectFailures`
3. **Check the JSON is valid.** This must print the new requirement:

   ```bash
   node -e "const r=require('./requirements/requirements.json'); console.log(r.length + ' requirements, last: ' + r.at(-1).id)"
   ```

## 5. Run and check

With the app running (`npm start`), in a second terminal:

```bash
npm run typecheck
npx playwright test tests/<your-file>.spec.ts
```

Before the PR, run the whole suite in Docker, the same way CI does:

```bash
docker compose up --build --abort-on-container-exit --exit-code-from qa
```

**Prove the tests can fail.** Break the feature on purpose for a moment, check that the right test fails, then undo it. For a bug worth showing, add an opt-in switch like `INJECT_DEMO_DEFECT`.

## 6. Update the README

- **Key Features:** one bullet for the feature.
- **Test Execution Results:** total tests, test runs and requirements covered, with the date of the run. Use the numbers from the latest green CI run.
- **Test groups table:** one row with the ID range and what the tests check.
- **A short section** on how to use the feature.
- **Project Structure:** the new files.

## 7. Pull request

- Work on a new branch, never on `main`.
- Add only the files for this feature. Leave out `package-lock.json` if `npm install` changed it.
- **Merge only when the GitHub Actions check is green.**