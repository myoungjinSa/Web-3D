Web-3D 씬 편집기에서 MJKernel 선택 모듈을 빌드하려면 Emscripten과 Ninja를 활성화한 터미널에서 실행합니다.

```powershell
emcmake cmake -S . -B node_modules/.cache/scene-picking -G Ninja -DCMAKE_BUILD_TYPE=Release
cmake --build node_modules/.cache/scene-picking --target scene_picking
npm run dev
```

CMake는 이 폴더에 `scene_picking.js`와 `scene_picking.wasm`을 생성합니다. 뷰포트의 상태가 `MJKernel · WASM`이면 메시 교차 판정에 MJKernel을 사용합니다. 파일을 불러올 수 없으면 Three.js로 선택을 처리합니다.

`npm run build`는 웹 앱과 이 폴더에 생성된 자산을 `dist`에 복사합니다.

큐브를 선택하고 속성 패널에서 **이미지 불러오기**를 누르면 브라우저가 파일을 RGBA 픽셀로 디코딩합니다. MJKernel의 `Image::Picture`가 행 순서를 바꿔 GPU 텍스처에 맞추고, Three.js가 큐브의 UV에 적용합니다.

RiggedFigure의 끝 관절을 선택하고 **IK 사용**을 켠 뒤 `T`로 이동 기즈모를 드래그하면 MJKernel의 `Animation::IKChainGeometry`가 목표 위치에 맞는 관절 위치를 계산합니다. **체인 길이**는 움직일 상위 관절의 수입니다.
