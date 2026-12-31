# SnowFlare on 64-bit Windows 10

1. Install [Node.js 24 LTS for Windows x64](https://nodejs.org/en/download) with npm. Use a current Chrome or Edge browser with WebGL 2 and hardware acceleration enabled.
2. Extract the ZIP to a writable folder. Open Command Prompt in the folder containing package.json.
3. Run the following commands. Internet access is needed for installation.

    node -v
    npm ci
    node --import tsx --test src/lib/blenderCourse.test.ts
    node --import tsx server/mujoco/test-integration.ts
    npm run dev:all

4. Keep that window open. Open http://localhost:3000 in your browser. The API runs on port 3001. Register a local test account, create rider, board and Big Air trail presets, then select them in Simulation and choose Run Simulation. Check Jump Replay for the blue course lines and orange lip. Stop with Ctrl+C.
5. If the page opens but simulations fail, check http://localhost:3000/api/health for an OK status and inspect the server terminal.

npm installs the project dependencies, including Three.js, MuJoCo WASM and better-sqlite3. No separate database, AI key, Blender or Python installation is required for a normal run. If npm reports a better-sqlite3 native build failure, verify Node 24 x64 and network access to GitHub release downloads. If a source build is required, install Python 3.12 and Visual Studio 2022 Build Tools with Desktop development with C++ and a Windows SDK, then retry npm ci.

For model editing only, see [the Blender workflow](docs/big-air.md). Blender 4.3.2 was used for export. The optional course generator also uses standalone Python 3. Git is optional for ZIP users. Keep this development server on a trusted private network.
