.PHONY: setup db db-stop migrate seed api web test test-api test-web lint lint-api lint-web

setup: ## Install packages and create missing .env files
	cd backend && uv sync
	cd frontend && npm ci
	@test -f backend/.env || cp backend/.env.example backend/.env
	@test -f frontend/.env || cp frontend/.env.example frontend/.env

db: ## Start the local database
	@scripts/db.sh start

db-stop: ## Stop the local database
	@scripts/db.sh stop

migrate: db ## Bring the database tables up to date
	cd backend && uv run alembic upgrade head

seed: db ## Load the example data, only into a local database
	cd backend && uv run python -m app.seed --check
	@$(MAKE) migrate
	cd backend && uv run python -m app.seed

api: ## Run the API on port 8000
	cd backend && uv run uvicorn app.main:app --reload --port 8000

web: ## Run the React app on port 5173
	cd frontend && npm run dev

test: test-api test-web ## Run all tests

test-api: db
	cd backend && uv run pytest

test-web:
	cd frontend && npm test

lint: lint-api lint-web ## Check code style

lint-api:
	cd backend && uv run ruff check . && uv run ruff format --check .

lint-web:
	cd frontend && npm run lint
