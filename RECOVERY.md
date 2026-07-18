# RDM Core Gym - Recovery Guide

## Stable Checkpoints

### Members Stable
Tag:
members-stable-v1

### Dashboard Stable
Tag:
dashboard-stable-v1

---

# IMPORTANT

Before restoring anything:

1. Check current changes

```bash
git status
```

If there are important uncommitted changes, back them up first.

---

# Restore Dashboard Stable Version

Verify available tags:

```bash
git tag
```

You should see:

- members-stable-v1
- dashboard-stable-v1

Create a restore branch:

```bash
git switch -c restore-dashboard dashboard-stable-v1
```

OR if you want to move the current branch back:

```bash
git checkout dashboard-stable-v1
```

---

# Return to Latest Development

```bash
git switch main
```

```bash
git pull origin main
```

---

# Emergency Recovery

Restore latest GitHub version:

```bash
git reset --hard origin/main
```

WARNING:
This removes local uncommitted changes.

---

# Standard Development Workflow

1. AI generates code.
2. Copy only modified files into local project.
3. Test everything.
4. git status
5. git add .
6. git commit -m "Meaningful commit message"
7. git push origin main
8. Create a new tag

Example:

```bash
git tag attendance-stable-v1
git push origin attendance-stable-v1
```

---

# Rules

- Never use git push --force.
- Never use git reset --hard until backup is confirmed.
- Always test before commit.
- Always create a tag after a major stable milestone.

---

Last Verified Stable Version:

dashboard-stable-v1

Status:

✅ Members Module Working

✅ Dashboard Working

Date:
2026-07-18