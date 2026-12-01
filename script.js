// MediaPipeのジェスチャー認識機能と、推論に必要なWebAssemblyファイルを読み込む。
import {
  GestureRecognizer,
  FilesetResolver
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22/vision_bundle.mjs";

// HTML上の映像表示、認識結果、状態表示、操作ボタンを取得する。
const camera = document.querySelector("#camera");
const result = document.querySelector("#result");
const score = document.querySelector("#score");
const status = document.querySelector("#status");
const startButton = document.querySelector("#start");
const stopButton = document.querySelector("#stop");

// 認識器、カメラ映像、処理中状態、およびフレーム更新に使う値を保持する。
let recognizer;
let stream;
let running = false;
let frameId;
let lastTime = -1;

// MediaPipeの実行環境と、動画向け・片手用のジェスチャー認識モデルを準備する。
async function setupAI() {

  const vision =
    await FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22/wasm"
    );

  recognizer =
    await GestureRecognizer.createFromOptions(vision, {

      baseOptions: {
        modelAssetPath:
          "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task"
      },

      runningMode: "VIDEO",
      numHands: 1

    });

}

// AIモデルとユーザー向きカメラを準備し、映像のジェスチャー認識を開始する。
async function startCamera() {

  // 二重起動を防ぐ。
  if (running) return;

  // 起動処理中の重複操作を防ぐ。
  startButton.disabled = true;
  stopButton.disabled = true;

  try {

    // モデルが未作成の場合だけ初期化し、カメラ映像を取得する。
    status.textContent = "AIモデルを準備しています…";

    if (!recognizer) {
      await setupAI();
    }

    stream =
      await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user"
        },
        audio: false
      });

    camera.srcObject = stream;
    await camera.play();

    // 新しい映像のフレームから認識できるよう時刻を初期化する。
    lastTime = -1;
    running = true;

    // 起動状態を画面に反映し、フレームごとの認識処理を始める。
    status.textContent = "カメラ起動中";
    stopButton.disabled = false;

    detectGesture();

  } catch (error) {

    // モデル準備やカメラ取得に失敗した場合も後片付けし、原因を表示する。
    stopCamera();
    status.textContent = error.message;
    console.error(error);

  }

}

// 新しいカメラ映像フレームをAIで解析し、認識結果を画面に表示する。
function detectGesture() {

  // 停止後に予約済みの処理が呼ばれても、認識を続けない。
  if (!running) return;

  // 映像が再生可能で、前回とは異なるフレームの場合だけ推論する。
  if (
    camera.readyState >= 2 &&
    camera.currentTime !== lastTime
  ) {

    lastTime = camera.currentTime;

    const prediction =
      recognizer.recognizeForVideo(
        camera,
        performance.now()
      );

    const hand = prediction.gestures[0]?.[0];

    if (hand) {

      // 最も確度の高いジェスチャー名と、その認識確度を表示する。
      const gesture = hand.categoryName;

      result.textContent = gesture;

      score.textContent =
        Math.round(hand.score * 100) + "%";

    } else {

      // 手やジェスチャーが認識されなかった場合は初期表示に戻す。
      result.textContent = "未認識";
      score.textContent = "";

    }

  }

  // 次の描画フレームでも認識処理を実行する。
  frameId = requestAnimationFrame(detectGesture);

}

// 認識ループとカメラ映像を停止し、画面とボタンを初期状態に戻す。
function stopCamera() {

  running = false;

  // 次のフレームに予約されている認識処理をキャンセルする。
  cancelAnimationFrame(frameId);

  if (stream) {
    // カメラの全トラックを停止して、端末のカメラを解放する。
    stream.getTracks().forEach(track => track.stop());
    stream = null;
  }

  // 映像と認識結果を消し、操作ボタンを停止後の状態にする。
  camera.srcObject = null;

  result.textContent = "未認識";
  score.textContent = "";
  status.textContent = "カメラ停止中";

  startButton.disabled = false;
  stopButton.disabled = true;

}

// 起動・停止ボタンを、それぞれカメラ制御処理に接続する。
startButton.addEventListener("click", startCamera);
stopButton.addEventListener("click", stopCamera);

// 起動前は停止ボタンを押せないようにする。
stopButton.disabled = true;
