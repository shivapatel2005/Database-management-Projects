@echo off
setlocal enabledelayedexpansion

cd /d "%~dp0"

echo Starting Spark Anomaly Detection Pipeline...

:: Kill old python processes
taskkill /F /IM python.exe >nul 2>&1

:: 1 Backend
echo [1/4] Starting FastAPI Backend...
start "Backend (Port 8000)" cmd /k "cd backend && python -m uvicorn main:app --reload --port 8000"

timeout /t 3 >nul

:: 2 Data Generator
echo [2/4] Starting Data Generator...
start "Data Generator (Port 9999)" cmd /k "python data_generator.py"

timeout /t 3 >nul

:: 3 Spark Processor
echo [3/4] Starting PySpark Processor...
set "HADOOP_HOME=%CD%\hadoop"
set "PATH=%HADOOP_HOME%\bin;%PATH%"
start "Spark Processor" cmd /k "python spark_processor.py"

:: 4 Frontend
echo [4/4] Starting Frontend Server...
start "Frontend (Port 5000)" cmd /k "cd frontend && python -m http.server 5000"

echo.
echo =====================================
echo Dashboard: http://localhost:5000
echo =====================================

start http://localhost:5000

pause