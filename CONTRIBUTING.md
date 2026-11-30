# Contribution Guidelines

I am currently the only contributor, and I plan to be for a while. However, I wouldn't be opposed to working with dedicated individuals, exchange ideas with fans of the genre or accepting fixes from the community.

Feel free to open an issue so we can start discussing!

## AI Disclosure

AI contributions are welcome, AI slop is not.

Always disclose what you built with AI and how you ensured the quality of your contribution.

## Project setup

Install the dependencies below, and run `pnpm dev:setup`

### Gitleaks

Install [Gitleaks](https://github.com/gitleaks/gitleaks#installing) before committing. The pre-commit hook expects `gitleaks` on your `PATH`.

On Windows:

```powershell
winget install --id Gitleaks.Gitleaks --exact --source winget
```

Restart your terminal after installation if needed, then check:

```bash
gitleaks version
```

### mkcerts

Install [mkcerts](https://github.com/FiloSottile/mkcert) to get an https certificate during development.

On Windows (you probably need to be admin):

```powershell
choco install mkcert
```

## Local CodeScene review

Install the `cs` executable on your `PATH` and run `cs auth login` once. For an unattended agent, provide `CS_ACCESS_TOKEN` in its shell environment. See the [CodeScene CLI setup guide](https://codescene.io/docs/cli/index.html).

From the workspace root, run `pnpm codescene` to review uncommitted changes. Run `pnpm codescene origin/main` to include changes already committed on your branch. Agents can run `cs delta --output-format json` from the same directory to read new findings as JSON.
