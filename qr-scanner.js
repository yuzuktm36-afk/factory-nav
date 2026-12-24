let cameraStream = null;

// カメラを起動
async function startCamera() {
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "environment"
      },
      audio: false
    });

    const video = document.getElementById("qrVideo");
    video.srcObject = cameraStream;
    await video.play();

    qrScanBusy = false;
    startQRDetection();
  } catch (error) {
    console.error("カメラ起動エラー:", error);
    alert("カメラを起動できませんでした。");
  }
}

// カメラを停止
function stopCamera() {
    stopQRDetection();

  if (cameraStream) {
    cameraStream.getTracks().forEach(track => track.stop());
    cameraStream = null;
  }

  const video = document.getElementById("qrVideo");
  if (video) video.srcObject = null;
}
// カメラ映像を解析するためのキャンバス
const qrCanvas = document.createElement("canvas");
const qrContext = qrCanvas.getContext("2d", {
  willReadFrequently: true
});

// QRコードを1回解析
function detectQRCode() {
  const video = document.getElementById("qrVideo");

  if (!video || video.readyState < 2) {
    return null;
  }

  qrCanvas.width = video.videoWidth;
  qrCanvas.height = video.videoHeight;

  qrContext.drawImage(
    video,
    0,
    0,
    qrCanvas.width,
    qrCanvas.height
  );

  const imageData = qrContext.getImageData(
    0,
    0,
    qrCanvas.width,
    qrCanvas.height
  );

  const result = jsQR(
    imageData.data,
    imageData.width,
    imageData.height
  );

  return result ? result.data : null;
}
// QR自動読取の状態管理
let qrScanTimer = null;
let qrScanBusy = false;

// QRコードを繰り返し確認
function startQRDetection() {
  stopQRDetection();

  qrScanTimer = setInterval(() => {
    if (qrScanBusy || !cameraStream) return;

    try {
      const qrText = detectQRCode();
      if (!qrText) return;

      qrScanBusy = true;
      stopQRDetection();
      stopCamera();

      // 読み取ったQRを入力欄に反映
      document.getElementById("qrInput").value = qrText;

      // 既存のJAMA解析・搬送先検索を実行
      testQR();

    } catch (error) {
      console.error("QR読取エラー:", error);
      qrScanBusy = false;
    }
  }, 250);
}

// QR自動読取を停止
function stopQRDetection() {
  if (qrScanTimer !== null) {
    clearInterval(qrScanTimer);
    qrScanTimer = null;
  }
}
// 到着確認用カメラを起動
async function startArrivalCamera() {
  try {
    // 製品QR用カメラを停止
    stopCamera();

    // 到着確認用カメラを起動
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "environment"
      },
      audio: false
    });

    const video = document.getElementById("arrivalVideo");
    video.srcObject = cameraStream;
    await video.play();

    startArrivalDetection();
  } catch (error) {
    console.error("到着確認カメラ起動エラー:", error);
    alert("到着確認用カメラを起動できませんでした。");
  }
}
// 到着確認用QRの自動読取
let arrivalScanTimer = null;

function startArrivalDetection() {
  stopArrivalDetection();

  arrivalScanTimer = setInterval(() => {
    const video = document.getElementById("arrivalVideo");

    if (!cameraStream || !video || video.readyState < 2) {
      return;
    }

    try {
      qrCanvas.width = video.videoWidth;
      qrCanvas.height = video.videoHeight;

      qrContext.drawImage(
        video, 0, 0, qrCanvas.width, qrCanvas.height
      );

      const imageData = qrContext.getImageData(
        0, 0, qrCanvas.width, qrCanvas.height
      );

      const result = jsQR(
        imageData.data,
        imageData.width,
        imageData.height
      );

      if (!result) return;

      const locationCode = result.data.trim().toUpperCase();

      // 置き場QRは英数字3文字のみ受け付ける
      if (!/^[A-Z0-9]{3}$/.test(locationCode)) {
        return;
      }

      stopArrivalDetection();
      stopCamera();

      document.getElementById("arrivalCodeInput").value =
        locationCode;

      checkArrival();

    } catch (error) {
      console.error("到着QR読取エラー:", error);
    }
  }, 250);
}

function stopArrivalDetection() {
  if (arrivalScanTimer !== null) {
    clearInterval(arrivalScanTimer);
    arrivalScanTimer = null;
  }
}
