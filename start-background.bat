@echo off
echo [NexusMedia] Building and Starting in Background...
call npm run deploy
echo.
echo [NexusMedia] Server is running in the background at http://localhost:5566
echo To view logs: npm run logs
echo To stop server: npm run stop:bg
pause
