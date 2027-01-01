# Phase 10: Final polish – Validation

The pull request can be merged when every box above "After the merge" is ticked.

## Automated checks

- [ ] `make lint` reports no problems
- [ ] `make test` passes, including the tests from earlier phases
- [ ] `npm audit` finds 0 problems
- [ ] Every fix has a test that fails without it
- [ ] All CI jobs are green on the pull request

## Full check 1: the agent, on the live app

- [x] Register, log in and log out work, and pages that need a login lead to the login page
- [x] Courses and tags can be created, renamed and deleted
- [x] Notes can be created, read, changed and deleted, with tags, status and review date
- [x] The filters for course, tag and status work together
- [x] Ask answers with sources, and says so when the notes don't have the answer
- [x] All four MCP tools work with a key, and a removed key stops working
- [x] A second account can't see or open anything of the first one
- [x] Every page works at 390 pixels and on a computer, without errors in the browser
- [x] The owner has the list of findings

## Full check 2: the owner, on the live app

- [ ] Register, log in and log out work, and pages that need a login lead to the login page
- [ ] Courses and tags can be created, renamed and deleted
- [ ] Notes can be created, read, changed and deleted, with tags, status and review date
- [ ] The filters for course, tag and status work together
- [ ] Ask answers with sources, and says so when the notes don't have the answer
- [ ] All four MCP tools work from Claude Code, and a removed key stops working
- [ ] The daily email can be turned on and confirmed, and arrives at 08:00
- [ ] A second account can't see or open anything of the first one
- [ ] Every page works on a phone and on a computer
- [ ] The server uses less than 1.7 GB of memory
- [ ] The accounts and notes from before the last deploy are still there
- [ ] Every finding of both checks is fixed, or the owner decided to leave it

## Findings

The list of both full checks. The owner decides about each one.

| # | Found by | What | Kind | Decision |
|:--:|---|---|---|---|
| 1 | Agent | In an answer of Ask, two words can look like one, such as "withNULL". The AI model sometimes writes a special narrow space that is hardly visible | Bug | |
| 2 | Agent | The browser tab has no icon | Idea | |
| 3 | Agent | The browser tab says "Study Shelf" on every page, so several tabs look the same | Idea | |
| 4 | Agent | `www.study-shelf.space` doesn't open, only the address without `www` | Idea | |

## README

- [ ] The live address is at the top and opens the app
- [ ] The steps in "Try the live app" work with a new account
- [ ] "Run it locally" and "Run the tests" work from a fresh copy of the repository
- [ ] All links and pictures work on GitHub
- [ ] The pictures show only example data

## Course requirements

- [ ] At least 5 own tables with a one-to-many and a many-to-many relationship, created by migrations
- [ ] Every phase has a spec, a branch and a merged pull request, and there are at least 10
- [ ] The exports of the n8n workflows are in the repository
- [ ] The MCP server has at least 3 tools, and one of them writes
- [ ] Terraform creates the hosting, CI tests every pull request and deploys every merge
- [ ] No key, password or connection string is in any commit
- [ ] No known bugs are left

## After the merge

- [ ] The deploy is green, and every fix works on the live app
- [ ] The closing pull request marks Phase 10 in the roadmap
