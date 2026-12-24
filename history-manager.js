// 搬送履歴データベース
const HISTORY_DB_NAME = "TransportNaviDB";
const HISTORY_DB_VERSION = 1;
const HISTORY_STORE_NAME = "transportHistory";

// IndexedDBを開く
function openHistoryDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(
      HISTORY_DB_NAME,
      HISTORY_DB_VERSION
    );

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      if (!db.objectStoreNames.contains(HISTORY_STORE_NAME)) {
        db.createObjectStore(HISTORY_STORE_NAME, {
          keyPath: "historyId"
        });
      }
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onerror = () => {
      reject(request.error);
    };
  });
}
// 搬送履歴を保存する
async function saveTransportHistory(history) {
  const db = await openHistoryDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(
      HISTORY_STORE_NAME,
      "readwrite"
    );

    const store = transaction.objectStore(HISTORY_STORE_NAME);

    store.add(history);

    transaction.oncomplete = () => {
      db.close();
      resolve(true);
    };

    transaction.onerror = () => {
      const error = transaction.error;
      db.close();
      reject(error);
    };

    transaction.onabort = () => {
      const error = transaction.error;
      db.close();
      reject(error);
    };
  });
}
// 搬送完了処理
async function completeTransport() {
  const button = document.getElementById("completeButton");
  const arrivalCode = document.getElementById("arrivalCodeInput")
    .value.trim().toUpperCase();

  // 保存直前にも照合条件を確認
  if (!currentWorker || !currentDestination ||
      arrivalCode !== currentDestination.destinationCode ||
      button.disabled) {
    alert("搬送完了できません。作業者と到着先を確認してください。");
    return;
  }

  button.disabled = true;

  const history = {
    historyId: crypto.randomUUID(),
    completedAt: new Date().toISOString(),
    completedAtJST: new Date().toLocaleString("ja-JP", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false
}),
    workerId: currentWorker.workerId,
    workerName: currentWorker.workerName,
    partNumber: currentDestination.partNumber,
    destinationCode: currentDestination.destinationCode,
    actualLocationCode: arrivalCode,
    result: "OK"
  };

  try {
    await saveTransportHistory(history);
    
    resetTransportScreen();

  } catch (error) {
    console.error("履歴保存失敗:", error);
    button.disabled = false;
    alert("履歴を保存できませんでした。再度お試しください。");
  }
}
// 保存済みの搬送履歴をすべて取得
async function getTransportHistories() {
  const db = await openHistoryDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(
      HISTORY_STORE_NAME,
      "readonly"
    );

    const store = transaction.objectStore(HISTORY_STORE_NAME);
    const request = store.getAll();

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onerror = () => {
      reject(request.error);
    };

    transaction.oncomplete = () => {
      db.close();
    };

    transaction.onabort = () => {
      db.close();
      reject(transaction.error);
    };
  });
}
// 搬送履歴をCSV出力
async function exportTransportCSV() {
  try {
    const histories = await getTransportHistories();
    histories.sort((a, b) => new Date(a.completedAt) - new Date(b.completedAt));

    if (histories.length === 0) {
      alert("出力する搬送履歴がありません");
      return;
    }

    const headers = [
      "完了日時",
      "作業者ID",
      "作業者名",
      "品番",
      "指定搬送先",
      "実際の置き場",
      "判定",
      "履歴ID"
    ];

    // CSVの各項目を安全に文字列化
    const escapeCSV = (value) => {
      const text = String(value ?? "");
      const safe = /^[=+\-@\t\r\n]/.test(text)
        ? "'" + text
        : text;
      return '"' + safe.replace(/"/g, '""') + '"';
    };

    const rows = histories.map(h => [
      new Date(h.completedAt).toLocaleString("ja-JP", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false
}),
      h.workerId,
      h.workerName,
      h.partNumber,
      h.destinationCode,
      h.actualLocationCode,
      h.result,
      h.historyId
    ]);

    const csv = [headers, ...rows]
      .map(row => row.map(escapeCSV).join(","))
      .join("\r\n");

    // Excelで日本語・ミャンマー語が文字化けしにくいUTF-8 BOM付き
    const blob = new Blob(["\uFEFF", csv], {
      type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "TransportHistory_" +
      new Date().toISOString().slice(0, 10) + ".csv";

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);

  } catch (error) {
    console.error("CSV出力エラー:", error);
    alert("CSV出力に失敗しました");
  }
}
// 次の搬送に向けて画面をリセット
function resetTransportScreen() {
  // 搬送情報を解除
  currentDestination = null;

  // QR入力欄を初期化
  document.getElementById("qrInput").value = "";
  document.getElementById("qrResult").textContent = "";

  // 搬送先案内を非表示
  document.getElementById("destinationCard").style.display = "none";
  document.getElementById("homeScreen").style.display = "block";
  document.getElementById("historyCard").style.display = "block";

  // 到着確認を初期化
  document.getElementById("arrivalCard").style.display = "none";
  document.getElementById("arrivalCodeInput").value = "";
  document.getElementById("arrivalResult").textContent = "";

  // NG時の写真を非表示
  document.getElementById("arrivalCorrectImage").style.display = "none";

  // 搬送完了ボタンを無効化
  const button = document.getElementById("completeButton");
  button.disabled = true;
  button.style.display = "none";

  // 背景色を初期状態へ戻す
  document.body.style.backgroundColor = "#f1f5f9";

  document.querySelectorAll(".card").forEach(card => {
    card.style.backgroundColor = "white";
  });
  // 次のQR読取画面へ戻る
window.scrollTo({
  top: 0,
  behavior: "instant"
});
}