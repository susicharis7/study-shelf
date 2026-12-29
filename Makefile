.PHONY: setup db db-stop migrate seed api web n8n n8n-stop n8n-import test test-api test-web lint lint-api lint-web

setup: ## Install packages, add missing settings and download the models for Ask
	cd backend && uv sync
	cd frontend && npm ci
	@scripts/env.sh
	cd backend && uv run python -m app.download_models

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

n8n: ## Start n8n on port 5678, in its own Docker machine
	@scripts/n8n.sh start

n8n-stop: ## Stop n8n and its Docker machine
	@scripts/n8n.sh stop

n8n-import: ## Load the workflows into n8n. This replaces them there and switches them off
	@scripts/n8n.sh import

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
