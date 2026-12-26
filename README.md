# Sasanka Gunasekara: portfolio

A static site with no build step. GitHub Pages serves these files as they are.

| File | Job |
| --- | --- |
| `index.html` | Home page: about, projects, skills, contact |
| `engine.html` | Engine project page |
| `style.css` | Colours, type and layout |
| `app.js` | The moving horizon |
| `replay.js` | The engine replay |
| `flights.js` | Predictions used by the replay |
| `engine-health/` | Built copy of the dashboard, with saved predictions so it needs no server |

**Add your email and LinkedIn:** open `index.html`, find "Add your own details", and follow the note.

**Preview on your computer:** `python -m http.server 8000`, then open http://localhost:8000.

Engine data: NASA C-MAPSS FD001. Typeface: B612 (licence in `fonts/`).
