.PHONY: setup db db-stop api test test-api lint lint-api

setup: ## Install packages and create missing .env files
	cd backend && uv sync
	@test -f backend/.env || cp backend/.env.example backend/.env

db: ## Start the local database
	@scripts/db.sh start

db-stop: ## Stop the local database
	@scripts/db.sh stop

api: ## Run the API on port 8000
	cd backend && uv run uvicorn app.main:app --reload --port 8000

test: test-api ## Run all tests

test-api: db
	cd backend && uv run pytest

lint: lint-api ## Check code style

lint-api:
	cd backend && uv run ruff check . && uv run ruff format --check .
