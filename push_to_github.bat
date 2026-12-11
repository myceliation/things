@echo off
setlocal EnableExtensions
title Push "things" to GitHub
cd /d "%~dp0"
set "OWNER=myceliation"
set "REPO=things"
set "SITE=https://%OWNER%.github.io/%REPO%/"
echo.
echo  Push "things" to github.com/%OWNER%/%REPO%
echo  Folder: %CD%
echo  ------------------------------------------------------------

echo [1/7] Checking for git...
where git >nul 2>nul || (echo   [FAIL] git is not installed. Install it with:  winget install --id Git.Git -e & goto :fail)
echo   [OK]

echo [2/7] Checking for the GitHub CLI (gh)...
where gh >nul 2>nul || (echo   [FAIL] gh is not installed. Install it with:  winget install --id GitHub.cli -e   then reopen this window. & goto :fail)
echo   [OK]

echo [3/7] Checking GitHub sign-in...
gh auth status >nul 2>nul
if errorlevel 1 (
  echo   Not signed in. A browser window will open.
  gh auth login --hostname github.com --git-protocol https --web || (echo   [FAIL] Sign-in did not finish. & goto :fail)
)
gh auth setup-git >nul 2>nul
echo   [OK]

echo [4/7] Preparing the local repository...
if exist "setup\crawl.yml" (
  if not exist ".github\workflows" mkdir ".github\workflows"
  copy /Y "setup\crawl.yml" ".github\workflows\crawl.yml" >nul
  copy /Y "setup\links.yml" ".github\workflows\links.yml" >nul
  if exist "setup\places.yml" copy /Y "setup\places.yml" ".github\workflows\places.yml" >nul
  if exist ".github\workflows\trails.yml" del /Q ".github\workflows\trails.yml" >nul
  echo   [OK] Installed the crawler, places-and-trails and link-check workflows from the setup folder.
)
if exist "%USERPROFILE%\Downloads\things-grab\*.csv" (
  where python >nul 2>nul && (
    python -m pip install --quiet zipcodes >nul 2>nul
    python tools\ingest_grabs.py "%USERPROFILE%\Downloads\things-grab" && echo   [OK] Read the Things Grabber files into the site.
  ) || echo   [WARN] Python not found, so the grabber files were not read. Run: python tools\ingest_grabs.py
)
rem Mineral localities from the Mindat API (key in the hubs api-keys.json, never published). Refreshed when over 30 days old.
if exist "..\..\api-keys.json" (
  where python >nul 2>nul && (
    python -c "import os,time,sys;p='data/notable-mindat.json';sys.exit(0 if (not os.path.exists(p) or time.time()-os.path.getmtime(p)>30*86400) else 1)" && (
      echo   Updating mineral localities from Mindat ^(can take half an hour^)...
      set PYTHONUTF8=1
      python tools\mindat_local.py && echo   [OK] Mineral localities updated.
    )
  )
)
rem Event sites that refuse GitHub's servers (Eventbrite and others): read them in Chrome on this PC. CSVs stay in _offline\grab for review.
where python >nul 2>nul && (
  python -c "import playwright" >nul 2>nul && (
    echo   Reading blocked event sites in Chrome ^(about ten minutes^)...
    set PYTHONUTF8=1
    python tools\grab_local.py && echo   [OK] Added events from blocked sites.
  ) || echo   [INFO] Playwright not installed, so blocked event sites were skipped. Install: python -m pip install playwright
)
if exist "..\omega-job-search\results\usajobs.csv" (
  where python >nul 2>nul && (
    echo   Scanning saved job postings for certificates (about two minutes^)...
    set PYTHONUTF8=1
    python tools\my_cert_scan.py "..\omega-job-search" && echo   [OK] Updated the certificate counts on /me.
  ) || echo   [WARN] Python not found, so the /me certificate counts were not updated.
)
if not exist ".git" (
  git init -b main >nul || (echo   [FAIL] git init failed. & goto :fail)
)
git config user.name >nul 2>nul || git config user.name "%OWNER%"
git config user.email >nul 2>nul || git config user.email "%OWNER%@users.noreply.github.com"
git add -A
git diff --cached --quiet
if errorlevel 1 (
  git commit -q -m "Update things site" || (echo   [FAIL] Commit failed. & goto :fail)
  echo   [OK] Changes committed.
) else (
  echo   [OK] Nothing new to commit.
)

echo [5/7] Creating or updating github.com/%OWNER%/%REPO%...
gh repo view %OWNER%/%REPO% >nul 2>nul
if errorlevel 1 (
  gh repo create %OWNER%/%REPO% --public --description "Events, meetups, classes, clubs, places and trails across North America" --source . --remote origin --push || (echo   [FAIL] Could not create the repository. & goto :fail)
  echo   [OK] Repository created and pushed.
) else (
  git remote get-url origin >nul 2>nul || git remote add origin https://github.com/%OWNER%/%REPO%.git
  git pull --rebase -q origin main 2>nul
  git push -u origin main || (echo   [FAIL] Push failed. If the crawler changed files at the same time, run this again. & goto :fail)
  echo   [OK] Pushed.
)

echo [6/7] Turning on GitHub Pages (main branch, root folder)...
gh api -X POST repos/%OWNER%/%REPO%/pages -f "source[branch]=main" -f "source[path]=/" >nul 2>nul
gh api repos/%OWNER%/%REPO%/pages >nul 2>nul || (echo   [WARN] Pages is not on yet. Turn it on in Settings ^> Pages: branch main, folder /root. & goto :step7)
echo   [OK] Pages is on. The first build takes a minute or two.

:step7
echo [7/7] Starting the event crawler, link check and places robot...
gh workflow run crawl.yml -R %OWNER%/%REPO% >nul 2>nul && (echo   [OK] Crawler started. Results appear on the site in a few minutes.) || (echo   [WARN] Could not start the crawler yet. It runs on its own every day, or start it from the Actions tab.)
gh workflow run links.yml -R %OWNER%/%REPO% >nul 2>nul
gh workflow run places.yml -R %OWNER%/%REPO% >nul 2>nul && (echo   [OK] Places-and-trails robot started. The first squares appear within the hour.) || (echo   [WARN] Start "Build places, trails and notable places" from the Actions tab.)

echo  ------------------------------------------------------------
echo  Done.
echo  Site:     %SITE%
echo  Personal: %SITE%me/
echo  Repo:     https://github.com/%OWNER%/%REPO%
echo.
pause
exit /b 0

:fail
echo  ------------------------------------------------------------
echo  Stopped. Fix the step marked [FAIL] and run this file again.
echo.
pause
exit /b 1
