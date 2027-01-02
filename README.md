# Aming Alagad bots

A video bots app with a pixel-art office. Type a story topic and the bots write a Tagalog cartoon, film it to MP4, add an ElevenLabs voice, caption it and give it a posting time.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The page and its styles |
| `app.js` | The bots, panels, workflow, schedule, voice and filming |
| `office.js` | The isometric office and the walking robots |
| `engine.js` | The cartoon engine and story rules, made from the pinoy-story-animation skill |
| `stage3d.js` | The 3D look, switched off at the moment (`WITH3D` in `app.js`). Built from the `3d` folder, which has its own README |
| `muxer.js` | mp4-muxer 5.2.2 (MIT), writes the MP4 file |
| `join.js` | joins the videos of an album into one long MP4 for YouTube |
| `standalone.js` | Saves to the browser when the page runs outside Claude |
| `build_engine.py` | Rebuilds `engine.js` from a copy of github.com/Pilyojay/pinoy-story-animation. The usage is at the top of the file |

## Run it

Serve the folder, for example `python3 -m http.server`, and open it in Chrome.

| | Inside Claude | As its own website |
| --- | --- | --- |
| Office, panels, schedule, loading videos | Yes | Yes |
| Adding a voice file and filming a saved story | Yes | Yes |
| Claude writes stories and captions | Yes | No, needs a server and a Claude API key |
| ElevenLabs records the voice | Yes | No, needs a server and an ElevenLabs API key |
| Where videos are saved | With the app in Claude | In that one browser |

Never put an API key in these files. Anyone who opens the website could read it.
