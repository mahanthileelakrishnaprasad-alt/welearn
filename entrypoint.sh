#!/bin/sh
set -e
DB_DIR="${DB_DIR:-/data}"
mkdir -p "$DB_DIR"
python manage.py restore_db
python manage.py migrate --noinput
python manage.py createcachetable
exec gunicorn tobelearned.wsgi:application --bind 0.0.0.0:${PORT:-8000} --workers 2 --timeout 60
