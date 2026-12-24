function parseJamaQR(qrText) {
    const text = String(qrText ?? "");
  
    // 1. ヘッダーと項目数を確認
    if (!text.startsWith("JAMABA3LINE")) {
      throw new Error("対応していないQR形式です");
    }
  
    if (text.length < 19) {
      throw new Error("QRデータが短すぎます");
    }
  
    const itemCount = Number(text.slice(16, 19));
  
    if (!Number.isInteger(itemCount) ||
        itemCount < 1 || itemCount > 50) {
      throw new Error("項目数が不正です");
    }
  
    // 2. 項目定義を読み取る
    const definitions = [];
    let position = 19;
  
    for (let i = 0; i < itemCount; i++) {
      const id = text.slice(position, position + 3);
      const lengthText = text.slice(position + 3, position + 5);
      const length = Number(lengthText);
  
      if (!/^\d{3}$/.test(id) ||
          !/^\d{2}$/.test(lengthText)) {
        throw new Error("項目定義が不正です");
      }
  
      definitions.push({ id, length });
      position += 5;
    }
  
    // 3. データ部分を抽出
    const data = {};
  
    for (const definition of definitions) {
      const value = text.slice(
        position,
        position + definition.length
      );
  
      if (value.length !== definition.length) {
        throw new Error("データが不足しています");
      }
  
      data[definition.id] = value;
      position += definition.length;
    }
  
    // 4. 品番とロケーションを取得
    const partNumber = data["104"];
    const locationCode = data["151"] ?? null;
  
    if (!partNumber || !/^[A-Z0-9]{10}$/.test(partNumber)) {
      throw new Error("品番104が不正です");
    }
  
    if (locationCode &&
        !/^[A-Z0-9]{3}$/.test(locationCode)) {
      throw new Error("ロケーション151が不正です");
    }
  
    return {
      itemCount,
      partNumber,
      locationCode,
      mode: locationCode ? "LOCATION" : "MASTER",
      data
    };
  }