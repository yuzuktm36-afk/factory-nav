// マスタデータ保存用
let partsMaster = [];
let locationsMaster = [];
let workersMaster = [];

// JSONファイルを読み込む
async function loadMasters() {
  try {
    const [partsResponse, locationsResponse, workersResponse] =
      await Promise.all([
        fetch("./data/parts.json"),
        fetch("./data/locations.json"),
        fetch("./data/workers.json")
      ]);

    if (!partsResponse.ok ||
        !locationsResponse.ok ||
        !workersResponse.ok) {
      throw new Error("マスタファイルの取得に失敗しました");
    }

    partsMaster = await partsResponse.json();
    locationsMaster = await locationsResponse.json();
    workersMaster = await workersResponse.json();

    console.log("マスタ読込成功", {
      parts: partsMaster.length,
      locations: locationsMaster.length,
      workers: workersMaster.length
    });

    return true;

  } catch (error) {
    console.error("マスタ読込エラー:", error);
    return false;
  }
}
// QR解析結果から搬送先を検索
function findDestination(qrResult) {
    const partNumber = qrResult.partNumber;
    const locationCode = qrResult.locationCode;
  
    // 品番マスタから一致する有効データを取得
    const matches = partsMaster.filter(
      p => p.enabled && p.partNumber === partNumber
    );
  
    if (matches.length === 0) {
      throw new Error("品番がマスタに登録されていません");
    }
  
    let destinationCode;
  
    if (locationCode) {
      // ID151がある場合は指定された搬送先を優先
      destinationCode = locationCode;
    } else {
      // ID151がない場合は品番マスタから判定
      const destinations = [
        ...new Set(matches.map(p => p.destinationCode))
      ];
  
      if (destinations.length !== 1) {
        throw new Error("搬送先が複数あります。追加明示QRを確認してください");
      }
  
      destinationCode = destinations[0];
    }
  
    // 搬送先マスタを検索
    const destination = locationsMaster.find(
      l => l.enabled && l.locationCode === destinationCode
    );
  
    if (!destination) {
      throw new Error("搬送先マスタに登録されていません");
    }
    return {
      partNumber,
      destinationCode,
      nameJa: destination.nameJa,
      nameMy: destination.nameMy,
      image: destination.image
    };
  }
  // 現在の作業者
let currentWorker = null;

// 作業者IDから登録
function registerWorker() {
  const input = document.getElementById("workerIdInput");
  const result = document.getElementById("workerResult");

  const workerId = input.value.trim();

  // 作業者マスタから検索
  const worker = workersMaster.find(
    w => w.enabled && w.workerId === workerId
  );

  if (!worker) {
    result.textContent =
      "作業者が登録されていません / ဝန်ထမ်းစာရင်းမရှိပါ";
    result.style.color = "red";
    return;
  }

  currentWorker = worker;
  document.getElementById("workerInputArea").style.display = "none";
  localStorage.setItem("transportWorkerId", worker.workerId);

  result.textContent =
    "登録完了：" + worker.workerName +
    " / စာရင်းသွင်းပြီးပါပြီ";

  result.style.color = "green";
}
// 保存済み作業者を復元
function restoreWorker() {
  const savedId = localStorage.getItem("transportWorkerId");

  if (!savedId) return;

  const worker = workersMaster.find(
    w => w.enabled && w.workerId === savedId
  );

  if (!worker) {
    localStorage.removeItem("transportWorkerId");
    return;
  }

  currentWorker = worker;
  document.getElementById("workerInputArea").style.display = "none";

  document.getElementById("workerIdInput").value =
    worker.workerId;

  const result = document.getElementById("workerResult");

  result.textContent =
    "作業者復元：" + worker.workerName +
    " / ဝန်ထမ်းအချက်အလက် ပြန်လည်ရယူပြီး";

  result.style.color = "green";
}
// 作業者交代
function changeWorker() {
  currentWorker = null;
  document.getElementById("workerInputArea").style.display = "block";
  localStorage.removeItem("transportWorkerId");

  document.getElementById("workerIdInput").value = "";

  const result = document.getElementById("workerResult");

  result.textContent =
    "作業者を解除しました / ဝန်ထမ်းကို ပြောင်းလဲပြီးပါပြီ";

  result.style.color = "orange";
}
// 現在の搬送先
let currentDestination = null;

// 到着先を照合
function checkArrival() {
  const input = document.getElementById("arrivalCodeInput");
  const result = document.getElementById("arrivalResult");

  const scannedCode = input.value.trim().toUpperCase();

  if (!currentDestination) {
    result.textContent = "搬送指示がありません";
    result.style.color = "red";
    return;
  }

  if (scannedCode === currentDestination.destinationCode) {
    result.textContent = "✅ OK / မှန်ကန်ပါသည်";
    result.style.color = "green";
    document.getElementById("arrivalCorrectImage").style.display = "none";
    document.getElementById("completeButton").disabled = false;
  
    document.body.style.backgroundColor = "#bbf7d0";
    document.querySelectorAll(".card").forEach(card => {
      card.style.backgroundColor = "#bbf7d0";
    });
  } else {
    result.textContent =
      "❌ NG / နေရာမှားနေပါသည်" +
  "\n正しい搬送先：" + currentDestination.nameJa +
  "\n" + currentDestination.nameMy;
  const correctImage =
  document.getElementById("arrivalCorrectImage");

correctImage.src = "./images/" + currentDestination.image;
correctImage.style.display = "block";

result.style.whiteSpace = "pre-line";
    result.style.color = "red";
    document.getElementById("completeButton").disabled = true;
  
    document.body.style.backgroundColor = "#fecaca";
    document.querySelectorAll(".card").forEach(card => {
      card.style.backgroundColor = "#fecaca";
    });
  }
  }
// 搬送先案内から到着確認画面へ切り替える
function showArrivalScreen() {
  if (!currentDestination) {
    alert("搬送先が設定されていません");
    return;
  }

  // 搬送先案内を非表示
  document.getElementById("destinationCard").style.display = "none";

  // 到着確認を表示
  document.getElementById("arrivalCard").style.display = "block";
  startArrivalCamera();

  // 画面を上部に戻す
 document.getElementById("arrivalCard").scrollIntoView({
  behavior: "smooth",
  block: "start"
}); 
}
