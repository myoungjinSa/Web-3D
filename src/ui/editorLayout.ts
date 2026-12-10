export function mountEditorLayout(app: HTMLElement) {
  app.innerHTML = `
    <header class="toolbar">
      <h1>Web-3D</h1>
      <button id="undo" type="button" disabled>실행 취소 <kbd>Ctrl Z</kbd></button>
    </header>
    <aside class="scene-panel" aria-label="씬">
      <h2>씬</h2>
      <button id="scene-cube" type="button" aria-pressed="false"><span aria-hidden="true">◇</span> <span id="scene-cube-name"></span></button>
      <button id="focus-rig" type="button" aria-pressed="false" disabled>RiggedFigure</button>
      <p id="rig-status" role="status">모델 로딩 중…</p>
      <div id="created-objects"></div>
    </aside>
    <main id="viewport" aria-label="3D 뷰포트">
      <div class="viewport-label">원근 뷰</div>
      <div class="viewport-tools" role="group" aria-label="변환 도구">
        <button id="translate-tool" type="button" aria-pressed="true" aria-keyshortcuts="T">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>
          </svg>
          <span>Translate</span><kbd>T</kbd>
        </button>
        <button id="rotate-tool" type="button" aria-pressed="false" aria-keyshortcuts="R">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20 8a8.5 8.5 0 1 0 .3 7M20 3v5h-5"/>
          </svg>
          <span>Rotate</span><kbd>R</kbd>
        </button>
        <button id="scale-tool" type="button" aria-pressed="false" aria-keyshortcuts="S">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3.5" y="14.5" width="6" height="6" rx="1"/>
            <path d="M10 14l10-10m-6 0h6v6"/>
          </svg>
          <span>Scale</span><kbd>S</kbd>
        </button>
        <div class="create-tools">
          <button id="create-menu-toggle" type="button" aria-expanded="false" aria-controls="create-menu">
            <span>+</span><span>Create</span><span aria-hidden="true">›</span>
          </button>
          <div id="create-menu" role="group" aria-label="도형 생성" hidden>
            <button id="create-cube" type="button" aria-pressed="false">Cube</button>
            <button id="create-sphere" type="button" aria-pressed="false">Sphere</button>
          </div>
        </div>
      </div>
      <p id="create-status" role="status" hidden></p>
    </main>
    <aside class="properties" aria-label="속성">
      <h2>속성</h2>
      <p id="empty-selection">오브젝트나 관절을 선택하세요.</p>
      <p id="selected-joint" hidden></p>
      <fieldset id="joint-ik" hidden>
        <legend>역운동학</legend>
        <div><input id="ik-enabled" type="checkbox"> <label for="ik-enabled">IK 사용</label></div>
        <label for="ik-length">체인 길이</label>
        <input id="ik-length" type="number" min="1" step="1" disabled>
        <p id="ik-status" role="status"></p>
      </fieldset>
      <fieldset id="position" hidden>
        <legend>위치</legend>
        <label class="axis-x">X <input type="number" step="any" data-axis="x"></label>
        <label class="axis-y">Y <input type="number" step="any" data-axis="y"></label>
        <label class="axis-z">Z <input type="number" step="any" data-axis="z"></label>
      </fieldset>
      <section id="texture-settings" hidden>
        <h3>텍스처</h3>
        <button id="load-texture" type="button" disabled>이미지 불러오기</button>
        <input id="texture-file" type="file" accept="image/png,image/jpeg,image/webp" hidden>
        <p id="texture-status" role="status"></p>
      </section>
    </aside>
    <footer><span>오른쪽 드래그로 회전 · 가운데 드래그로 이동 · 휠로 확대</span><span id="picker-status" role="status">MJKernel 로딩 중</span></footer>
  `
}

