# Launch of the ExpenseFlow port (porter launch step, contrib.pack-app.05)

Last launch: run **50398516830** (`port-launch.yml`, ci.json of this folder), on the port at commit 305c15f9. The port only: built as a
debug APK, every route opened and every state of `flow.json` reached on the hosted emulator. No original, no comparison.
An earlier launch (run 50394375176) stopped while booting the emulator (`sdkmanager failed or timed out`), before the port was built.

| Route | Opens | Screenshot |
|---|---|---|
| `/` | yes | root.png |
| `/transactions` | yes | transactions.png |
| `/budgets` | yes | budgets.png |
| `/goals` | yes | goals.png |
| `/recurring` | yes | recurring.png |
| `/categories` | yes | categories.png |
| `/reports` | yes | reports.png |
| `/analytics` | yes | analytics.png |

| State | Reached | Screenshot |
|---|---|---|
| dashboard | yes | state-dashboard.png |
| dashboard-scrolled | yes | state-dashboard-scrolled.png |
| transactions | yes | state-transactions.png |
| transactions-no-match | yes | state-transactions-no-match.png |
| budgets | yes | state-budgets.png |
| budget-create | yes | state-budget-create.png |
| goals | yes | state-goals.png |
| goal-add | yes | state-goal-add.png |
| recurring | yes | state-recurring.png |
| payment-add | yes | state-payment-add.png |
| categories | yes | state-categories.png |
| category-invalid | yes | state-category-invalid.png |
| reports | yes | state-reports.png |
| analytics | yes | state-analytics.png |
