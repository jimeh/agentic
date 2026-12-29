# GitHub Actions Tooling

Use this when GitHub Actions workflows exist and the repo needs local workflow
validation.

## Tools via mise

```toml
[tools]
arbitre = "latest"
pinact = "latest"
zizmor = "latest"
```

## Workflow Check Task

```toml
[tools]
arbitre = "latest"
pinact = "latest"
zizmor = "latest"

[tasks."ci:workflows"]
description = "Check GitHub Actions workflows"
run = [
  "arbitre",
  "zizmor --offline .",
  "pinact run --check",
]
```

Use mise for `arbitre`, `zizmor`, and `pinact` so workflow checks are available
before project dependencies are installed. A mise version without the `arbitre`
short name needs `"github:jdx/arbitre"` as the tool key.

[arbitre](https://arbitre.jdx.dev) is a maintained fork of actionlint. Use it
for new setups, and keep an established actionlint setup unless the user asks to
change it. Its default profile adds security and policy rules, such as pinned
actions and job timeouts. For a repository that is not ready for them,
`arbitre --profile correctness` is the close equivalent of actionlint.
