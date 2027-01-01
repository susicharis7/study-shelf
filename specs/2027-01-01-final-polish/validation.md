# Phase 10: Final polish – Validation

The pull request can be merged when every box above "After the merge" is ticked.

## Automated checks

- [x] `make lint` reports no problems
- [x] `make test` passes, including the tests from earlier phases
- [x] `npm audit` finds 0 problems
- [x] Every fix has a test that fails without it
- [x] All CI jobs are green on the pull request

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

- [x] Register, log in and log out work, and pages that need a login lead to the login page
- [x] Courses and tags can be created, renamed and deleted
- [x] Notes can be created, read, changed and deleted, with tags, status and review date
- [x] The filters for course, tag and status work together
- [x] Ask answers with sources, and says so when the notes don't have the answer
- [x] All four MCP tools work from Claude Code, and a removed key stops working
- [x] The daily email can be turned on and confirmed, and arrives at 08:00
- [x] A second account can't see or open anything of the first one
- [x] Every page works on a phone and on a computer
- [x] The server uses less than 1.7 GB of memory
- [x] The accounts and notes from before the last deploy are still there
- [x] Every finding of both checks is fixed, or the owner decided to leave it

## Findings

The list of both full checks. The owner decides about each one.

| # | Found by | What | Kind | Decision |
|:--:|---|---|---|---|
| 1 | Agent | In an answer of Ask, two words can look like one, such as "withNULL". The AI model sometimes writes a special narrow space that is hardly visible | Bug | Fixed |
| 2 | Agent | The browser tab has no icon | Idea | Build it, with a new logo |
| 3 | Agent | The browser tab says "Study Shelf" on every page, so several tabs look the same | Idea | Build it |
| 4 | Agent | `www.study-shelf.space` doesn't open, only the address without `www` | Idea | Build it |
| 5 | Owner | On a phone, the page behind an open window can be moved, and it stays there after the keyboard closes | Bug | Fixed |
| 6 | Owner | The password can't be seen while typing | Idea | Build it |
| 7 | Owner | Only notes show a message after saving, and it is at the bottom | Idea | Build it, at the top right |
| 8 | Agent, after the merge | The logo and the icon of the browser tab are missing on the live app, because the Docker image left out their new folder | Bug | Fixed in its own pull request. The image can no longer be built without them |
| 9 | CI, after the merge | A test fails now and then on a slow computer, because it looks for the keyboard a moment too early | Bug, only in the tests | Fixed in the closing pull request, also in four other tests |

## Improvements

- [x] The logo is in the sidebar and in the browser tab
- [x] Every page has its name in the browser tab
- [x] The eye shows and hides the password on both pages, also with the keyboard
- [x] Every change from the table in the requirements shows a message, on a computer at the top right and on a phone at the top
- [x] An error stays until it is closed, also inside an open window
- [x] On an iPhone, a swipe can't move the page behind an open window

## README

- [x] The live address is at the top and opens the app
- [x] The steps in "Try the live app" work with a new account
- [x] "Run it locally" and "Run the tests" work from a fresh copy of the repository
- [x] All links and pictures work on GitHub
- [x] The pictures show only example data

## Course requirements

- [x] At least 5 own tables with a one-to-many and a many-to-many relationship, created by migrations
- [x] Every phase before this one has a spec, a branch and a merged pull request, and there are at least 10
- [x] The exports of the n8n workflows are in the repository
- [x] The MCP server has at least 3 tools, and one of them writes
- [x] Terraform creates the hosting, CI tests every pull request and deploys every merge
- [x] No key, password or connection string is in any commit
- [x] No known bugs are left

## After the merge

- [x] The deploy is green, and every fix and improvement works on the live app
- [x] The logo is the icon when a phone adds the app to its home screen
- [x] `https://www.study-shelf.space` leads to the app, with a valid certificate
- [x] The closing pull request marks Phase 10 in the roadmap
