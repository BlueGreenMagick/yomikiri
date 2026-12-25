import { describe, expect, test } from "vitest";
import { RubyString, toHiragana, toKatakana } from "../features/japanese";

describe("RubyString", () => {
  test("generate", () => {
    expect(RubyString.generate("", "")).toEqual([]);
    // no reading
    expect(RubyString.generate("한국어", "*")).toEqual([{ base: "한국어" }]);
    expect(RubyString.generate("한국어", "")).toEqual([{ base: "한국어" }]);

    // match position
    expect(RubyString.generate("あエ本w1。", "あえほんw1。")).toEqual([
      { base: "あエ" },
      { base: "本", ruby: "ほん" },
      { base: "w1。" },
    ]);
    expect(RubyString.generate("読み切り", "よみきり")).toEqual([
      { base: "読", ruby: "よ" },
      { base: "み" },
      { base: "切", ruby: "き" },
      { base: "り" },
    ]);
    expect(RubyString.generate("お客", "おきゃく")).toEqual([
      { base: "お" },
      { base: "客", ruby: "きゃく" },
    ]);
    expect(RubyString.generate("パッとしない", "パッとしない")).toEqual([
      { base: "パッとしない" },
    ]);
  });

  test("generate complex", () => {
    // escape regex
    expect(RubyString.generate("日本語[の]言語", "にほんご[の]げんご")).toEqual(
      [
        { base: "日本語", ruby: "にほんご" },
        { base: "[の]" },
        { base: "言語", ruby: "げんご" },
      ],
    );

    expect(
      RubyString.generate("配信の否認不能", "はいしんのひにんふのう"),
    ).toEqual([
      { base: "配信", ruby: "はいしん" },
      { base: "の" },
      { base: "否認不能", ruby: "ひにんふのう" },
    ]);

    // both hiragana and katakana
    expect(RubyString.generate("ウケ狙い", "ウケねらい")).toEqual([
      { base: "ウケ" },
      { base: "狙", ruby: "ねら" },
      { base: "い" },
    ]);

    // TODO: furigana for joined-tokens may generate incorrectly
    /*
    expect(RubyString.generate("書式付き形式", "しょしきつきけいしき")).toEqual(
      [
        { base: "書式付", ruby: "しょしきつ" },
        { base: "き" },
        { base: "形式", ruby: "けいしき" },
      ]
    );
    */
  });

  test("generate katakana", () => {
    expect(RubyString.generate("ド真ん中", "どまんなか")).toEqual([
      { base: "ド" },
      { base: "真", ruby: "ま" },
      { base: "ん" },
      { base: "中", ruby: "なか" },
    ]);
    expect(RubyString.generate("ホーム", "ホーム")).toEqual([
      { base: "ホーム" },
    ]);
  });

  test("to Anki", () => {
    let rubies: RubyString;
    rubies = [{ base: "読", ruby: "よ" }, { base: "む" }];
    expect(RubyString.toAnki(rubies)).toEqual("読[よ]む");
    rubies = [
      { base: "本", ruby: "ほん" },
      { base: "屋", ruby: "や" },
    ];
    expect(RubyString.toAnki(rubies)).toEqual("本[ほん] 屋[や]");
  });

  test("to Anki keeps existing HTML", () => {
    const rubies = [
      { base: "&lt;" },
      { base: "<b>" },
      { base: "本", ruby: "ほん" },
      { base: "</b>" },
    ];
    expect(RubyString.toAnki(rubies)).toEqual("&lt;<b>本[ほん]</b>");
  });

  test("to Anki does not add leading space inside cloze", () => {
    const cat = { base: "猫", ruby: "ねこ" };
    const white = [{ base: "白", ruby: "しろ" }, { base: "い" }];

    expect(RubyString.toAnki([{ base: "{{c1::" }, cat, { base: "}}" }]))
      .toEqual("{{c1::猫[ねこ]}}");
    expect(RubyString.toAnki([{ base: "{{c1::" }, cat, { base: "::ねこ}}" }]))
      .toEqual("{{c1::猫[ねこ]::ねこ}}");
    expect(
      RubyString.toAnki([{ base: "{{c1::" }, ...white, { base: "{{c2::" }, cat, { base: "}}}}" }]),
    ).toEqual("{{c1::白[しろ]い{{c2::猫[ねこ]}}}}");
    expect(RubyString.toAnki([{ base: "{{c1,2,3::" }, cat, { base: "}}" }]))
      .toEqual("{{c1,2,3::猫[ねこ]}}");
  });

  test("to Anki does not add space after cloze", () => {
    const he = { base: "彼", ruby: "かれ" };
    const student = { base: "学生", ruby: "がくせい" };

    expect(RubyString.toAnki([he, { base: "{{c1::" }, { base: "が" }, { base: "}}" }, student]))
      .toEqual("彼[かれ]{{c1::が}}学生[がくせい]");
    // not a cloze
    expect(RubyString.toAnki([{ base: "{{が}}" }, student])).toEqual("{{が}} 学生[がくせい]");
  });

  test("to HTML", () => {
    let rubies: RubyString;
    rubies = [{ base: "読", ruby: "よ" }, { base: "む" }];
    expect(RubyString.toHtml(rubies)).toEqual("<ruby>読<rt>よ</rt></ruby>む");
    rubies = [
      { base: "本", ruby: "ほん" },
      { base: "の" },
      { base: "話", ruby: "はなし" },
    ];
    expect(RubyString.toHtml(rubies)).toEqual(
      "<ruby>本<rt>ほん</rt></ruby>の<ruby>話<rt>はなし</rt></ruby>",
    );
  });

  test("to HTML keeps existing HTML", () => {
    const rubies = [
      { base: "&lt;" },
      { base: "<b>" },
      { base: "本", ruby: "<i>ほん</i>" },
      { base: "</b>" },
    ];
    expect(RubyString.toHtml(rubies)).toEqual(
      "&lt;<b><ruby>本<rt><i>ほん</i></rt></ruby></b>",
    );
  });
});

describe("Japanese", () => {
  test("katakana to hiragana", () => {
    expect(toHiragana("私はハンバーグだ")).toBe("私ははんばーぐだ");
    expect(toHiragana("アルガポィ")).toBe("あるがぽぃ");
  });

  test("hiragana to katakana", () => {
    expect(toKatakana("コンソメを食べたい。")).toBe("コンソメヲ食ベタイ。");
    expect(toKatakana("あるがぽぃ")).toBe("アルガポィ");
  });
});
