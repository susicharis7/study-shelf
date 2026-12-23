.PHONY: db db-stop

db: ## Start the local database
	@scripts/db.sh start

db-stop: ## Stop the local database
	@scripts/db.sh stop
