# 대갈장군 단체 댄스

친구 얼굴을 최대 6명까지 넣고 머리통 색과 소품을 고르면, 모두 3D 대갈장군이 되어 무대에서 음악에 맞춰 춤춥니다.

- 커튼이 열리며 공연 시작, 16박마다 꽃가루
- 춤 바꾸기, 각자 막춤, 센터 뽑기(조명이 훑다가 한 명이 앞으로 나와 머리 두 배로 솔로), 피날레 포즈
- 젤리처럼 출렁이는 머리, 고깔모자/왕관/아프로/선글라스 소품, 발밑 이름표
- 생일 축하: 문구를 입력하고 빵빠레를 누르면 팡파르와 꽃가루와 함께 현수막이 펼쳐짐 (영상에도 들어감)
- 10초 영상 저장 (배경, 이름표, 음악 포함). 휴대폰에서는 바로 공유 가능
- 휴대폰 세로 화면에서는 4명 이상이면 뒷줄이 계단 위에 서는 두 줄 배치
사진은 브라우저 안에서만 처리되고 어디에도 올라가지 않습니다.

## 실행하기

```powershell
npm install
npm run dev
```

브라우저에서 http://localhost:3000 을 엽니다.
(Windows PowerShell에서 npm이 막히면 `npm.cmd install`, `npm.cmd run dev`)

## 어디를 고치면 되나요

| 바꾸고 싶은 것 | 파일 |
| --- | --- |
| 3D 캐릭터 모양, 춤 동작, 카메라 | `components/DanceStage3D.tsx` (춤은 `dance()` 안) |
| 제목, 안내 문구, 셔츠 색 | `components/DanceApp.tsx` |
| 얼굴 넣는 화면, 머리통 색 견본 | `components/FaceSetup.tsx` (`HEAD_COLORS`), `components/Cropper.tsx` |
| 소품 종류와 모양 | `components/DanceStage3D.tsx` (`ACCESSORIES`, `accessory()`) |
| 버튼, 센터 뽑기, 피날레, 영상 저장, 생일 축하 기본 문구 | `components/DanceApp.tsx` |
| 빵빠레 소리 | `lib/music.ts` (`fanfare()`) |
| 화면 색, 글꼴 | `app/globals.css` |
| 무대 배경 이미지 | `public/stage.jpg` |
| 음악과 박자 | `lib/music.ts` |
| 3D를 못 쓰는 브라우저용 2D 캐릭터 | `components/Dancer.tsx` |

## 음악

`public/music/dance.mp3` 를 반복 재생합니다. 지금 곡은 rosegarden13의
"Soda Pop (Saja Girls version)"의 1분 3초부터 16마디(126 BPM, 30.5초)를 첫 박에 맞춰 잘라 낸 것입니다.
원곡이 있는 노래의 커버라서, 사이트를 누구나 볼 수 있게 공개하기 전에 사용해도 되는지 꼭 확인하세요.

곡을 바꾸려면 파일을 같은 이름으로 바꿔 넣고, `lib/music.ts` 의 `BPM`(곡 빠르기)과
`TRACK_FIRST_BEAT`(첫 박이 나오는 초), `TRACK_BEATS`(한 바퀴의 박 수)를 새 곡에 맞게 고쳐 주세요. 그래야 춤이 박자에 맞습니다.
mp3 파일이 없으면 직접 만든 8비트 리듬이 대신 나옵니다.

## 친구 사진

`test-faces/` 폴더는 테스트용 사진을 두는 곳이고, 깃허브에 올라가지 않도록 `.gitignore`에 넣어 두었습니다.
친구 얼굴이 인터넷에 공개되지 않게 이 폴더 밖에 사진을 두지 마세요.
