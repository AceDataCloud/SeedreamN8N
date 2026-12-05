const { test } = require("node:test");
const assert = require("node:assert/strict");
const { Seedream } = require("../dist/nodes/Seedream/Seedream.node.js");
const { taskResult } = require("../dist/nodes/Seedream/helpers.js");
const {
  AceDataSeedreamApi,
} = require("../dist/credentials/AceDataSeedreamApi.credentials.js");
const node = new Seedream();
const create = {
  resource: "image",
  operation: "generate",
  model: "doubao-seedream-5-0-lite-260128",
  prompt: "A matte blue ceramic mug on a clean white table, soft studio light",
  size: "2K",
  responseFormat: "url",
  simplify: true,
};
function context(parameters, responses = [], options = {}) {
  let next = 0;
  const calls = [];
  return {
    calls,
    getInputData: () =>
      Array.from({ length: options.count ?? 1 }, () => ({ json: {} })),
    getNode: () => ({
      name: "Test",
      type: "@acedatacloud/n8n-nodes-seedream.seedream",
      typeVersion: options.typeVersion ?? 1,
      parameters: {},
      position: [0, 0],
    }),
    getNodeParameter: (name, index, fallback) => {
      const p = Array.isArray(parameters) ? parameters[index] : parameters;
      return name in p ? p[name] : fallback;
    },
    continueOnFail: () => options.continueOnFail ?? false,
    helpers: {
      httpRequestWithAuthentication: async (credential, request) => {
        calls.push({ credential, ...request });
        const response = responses[next++];
        if (response instanceof Error) throw response;
        return response;
      },
      returnJsonArray: (data) => data.map((json) => ({ json })),
      constructExecutionMetaData: (data, meta) =>
        data.map((item) => ({ ...item, pairedItem: meta.itemData })),
    },
  };
}
async function submitted(p) {
  const ctx = context({ ...create, ...p }, [
    { task_id: "new", trace_id: "trace" },
  ]);
  await node.execute.call(ctx);
  return ctx.calls[0].body;
}
async function invalid(p, pattern) {
  const ctx = context({ ...create, ...p });
  await assert.rejects(node.execute.call(ctx), pattern);
  assert.equal(ctx.calls.length, 0);
}
test("creation submits exactly once with async=true and preserves selected model and item pairing", async () => {
  const ctx = context(create, [{ task_id: "new", trace_id: "trace" }]);
  const [out] = await node.execute.call(ctx);
  assert.equal(ctx.calls.length, 1);
  assert.equal(ctx.calls[0].url, "https://api.acedata.cloud/seedream/images");
  assert.equal(ctx.calls[0].credential, "aceDataSeedreamApi");
  assert.equal(ctx.calls[0].body.async, true);
  assert.equal(ctx.calls[0].body.model, create.model);
  assert.deepEqual(out[0].json, {
    taskId: "new",
    status: "submitted",
    finished: false,
    successful: null,
    traceId: "trace",
  });
  assert.deepEqual(out[0].pairedItem, { item: 0 });
});
test("credentials are masked and the test only queries an empty batch", () => {
  const c = new AceDataSeedreamApi();
  assert.equal(c.properties[0].typeOptions.password, true);
  assert.match(c.authenticate.properties.headers.Authorization, /Bearer/);
  assert.equal(c.test.request.url, "/seedream/tasks");
  assert.deepEqual(c.test.request.body, { action: "retrieve_batch", ids: [] });
});
test("missing tasks and malformed acknowledgments fail instead of reporting completion", async () => {
  await assert.rejects(
    node.execute.call(
      context({ resource: "task", operation: "get", taskId: "missing" }, [{}]),
    ),
    /not found/i,
  );
  await assert.rejects(
    node.execute.call(context(create, [{ success: true }])),
    /task ID/i,
  );
});
test("batch queries preserve input pairing and reject an empty or excessive ID list", async () => {
  const ctx = context(
    {
      resource: "task",
      operation: "getMany",
      taskIds: "a, b\nc",
      simplify: true,
    },
    [{ items: [{ id: "a" }, { id: "b" }, { id: "c" }] }],
  );
  const [out] = await node.execute.call(ctx);
  assert.deepEqual(ctx.calls[0].body, {
    action: "retrieve_batch",
    ids: ["a", "b", "c"],
  });
  assert.equal(out.length, 3);
  assert.deepEqual(out[2].pairedItem, { item: 0 });
  for (const ids of ["", Array(51).fill("a").join(",")]) {
    const bad = context({
      resource: "task",
      operation: "getMany",
      taskIds: ids,
    });
    await assert.rejects(node.execute.call(bad));
    assert.equal(bad.calls.length, 0);
  }
});
test("continue-on-fail preserves later inputs without retrying generation", async () => {
  const ctx = context(
    [create, create],
    [new Error("429 rate limit"), { task_id: "second" }],
    { count: 2, continueOnFail: true },
  );
  const [out] = await node.execute.call(ctx);
  assert.equal(ctx.calls.length, 2);
  assert.match(out[0].json.error, /429/);
  assert.equal(out[1].json.taskId, "second");
  assert.deepEqual(out[1].pairedItem, { item: 1 });
});
test("HTTP and API errors retain failure meaning", async () => {
  for (const error of [
    new Error("403 content rejected"),
    { success: false, error: { message: "Invalid request" } },
  ])
    await assert.rejects(
      node.execute.call(context(create, [error])),
      /rejected|Invalid request/i,
    );
});
test("example polling is bounded and cannot resubmit generation", () => {
  const w = require("../examples/generate-and-wait.json");
  const queue = ["Get Task"];
  const seen = new Set();
  while (queue.length) {
    const n = queue.shift();
    if (seen.has(n)) continue;
    seen.add(n);
    for (const branch of w.connections[n]?.main ?? [])
      for (const edge of branch) queue.push(edge.node);
  }
  assert.equal(seen.has("Create"), false);
  assert.equal(seen.has("Stop Waiting"), true);
  assert.equal(seen.has("Generation Failed"), true);
  assert.equal(w.nodes.find((n) => n.name === "Create").retryOnFail, false);
  assert.equal(JSON.stringify(w).includes("apiToken"), false);
  const agent = require("../examples/ai-agent-task-tool.json");
  assert.equal(
    agent.nodes.find((n) => n.name === "Get Task").type,
    "@acedatacloud/n8n-nodes-seedream.seedreamTool",
  );
});

const { PRO, LITE, V45, V40 } = require("../dist/nodes/Seedream/request.js");
const V55 = "doubao-seedream-5-5-261028";
const FLASH = "doubao-seedream-5-0-flash-260915";
test("image editing sends every full reference without adding legacy action fields", async () => {
  const body = await submitted({
    operation: "edit",
    imageUrls: "https://example.com/a.png\nhttps://example.com/b.png",
  });
  assert.deepEqual(body.image, [
    "https://example.com/a.png",
    "https://example.com/b.png",
  ]);
  assert.equal("action" in body, false);
});
test("image sets enforce reference plus output count and preserve opt-in parameters", async () => {
  const body = await submitted({
    operation: "edit",
    imageUrls: "https://example.com/a.png",
    sequential: true,
    maxImages: 3,
    options: { watermark: false, webSearch: true },
  });
  assert.deepEqual(body.sequential_image_generation_options, { max_images: 3 });
  assert.equal(body.watermark, false);
  assert.deepEqual(body.tools, [{ type: "web_search" }]);
  await invalid(
    { model: PRO, sequential: true },
    /does not support image sets/,
  );
  await invalid(
    {
      operation: "edit",
      imageUrls: Array(14).fill("https://example.com/a.png").join("\n"),
      sequential: true,
      maxImages: 2,
    },
    /exceed 15/,
  );
});
test("Pro layer decomposition allows no prompt, requires one input and omits forbidden defaults", async () => {
  const body = await submitted({
    operation: "decompose",
    model: PRO,
    prompt: "",
    imageUrls: "https://example.com/a.png",
    size: "auto",
  });
  assert.equal(body.layer_decomposition, true);
  assert.equal("prompt" in body, false);
  for (const name of [
    "stream",
    "tools",
    "background",
    "sequential_image_generation",
  ])
    assert.equal(name in body, false);
  await invalid(
    {
      operation: "decompose",
      model: LITE,
      imageUrls: "https://example.com/a.png",
    },
    /requires.*Pro/,
  );
  await invalid(
    {
      operation: "decompose",
      model: PRO,
      imageUrls: "https://example.com/a.png\nhttps://example.com/b.png",
    },
    /1 to 1/,
  );
});
test("transparent editing requires Pro, one input and PNG output", async () => {
  const body = await submitted({
    operation: "edit",
    model: PRO,
    imageUrls: "https://example.com/a.png",
    options: { background: "transparent", outputFormat: "png" },
  });
  assert.equal(body.background, "transparent");
  await invalid(
    {
      operation: "edit",
      model: PRO,
      imageUrls: "https://example.com/a.png",
      options: { background: "transparent" },
    },
    /PNG/,
  );
  await invalid(
    {
      operation: "decompose",
      model: PRO,
      imageUrls: "https://example.com/a.png",
      options: { background: "opaque" },
    },
    /editing/,
  );
});
test("model-specific sizes and features fail before paid requests", async () => {
  for (const p of [
    { model: PRO, size: "4K" },
    { model: V45, size: "1K" },
    { size: "0x10" },
    { model: V40, options: { outputFormat: "png" } },
    { model: PRO, options: { webSearch: true } },
    { model: LITE, options: { optimizePrompt: "fast" } },
    { model: V45, options: { optimizePrompt: "fast" } },
  ])
    await invalid(p);
  assert.deepEqual(
    (await submitted({ model: PRO, options: { optimizePrompt: "fast" } }))
      .optimize_prompt_options,
    { mode: "fast" },
  );
});
test("reference counts and URLs are validated", async () => {
  await invalid({ operation: "edit", imageUrls: "" });
  await invalid({ operation: "edit", imageUrls: "file:///private/image.png" });
  await invalid({
    operation: "edit",
    model: PRO,
    imageUrls: Array(11).fill("https://example.com/a.png").join("\n"),
  });
  assert.deepEqual(
    (
      await submitted({
        operation: "edit",
        imageUrls: "data:image/png;base64,YQ==",
      })
    ).image,
    ["data:image/png;base64,YQ=="],
  );
});
test("task completion preserves layer metadata and terminal errors", async () => {
  const data = [
    {
      image_url: "https://example.com/layer.png",
      z_index: 1,
      bounding_box: { absolute: [0, 0, 10, 20] },
    },
  ];
  const raw = { id: "a", finished_at: 1, response: { success: true, data } };
  const [out] = await node.execute.call(
    context(
      { resource: "task", operation: "get", taskId: "a", simplify: true },
      [raw],
    ),
  );
  assert.equal(out[0].json.status, "succeeded");
  assert.deepEqual(out[0].json.data, data);
  assert.equal(taskResult({ id: "a", success: true }).finished, false);
  assert.equal(
    taskResult({
      id: "a",
      response: { success: false, error: { code: "rejected" } },
    }).successful,
    false,
  );
  const [unchanged] = await node.execute.call(
    context(
      { resource: "task", operation: "get", taskId: "a", simplify: false },
      [raw],
    ),
  );
  assert.deepEqual(unchanged[0].json, raw);
});

test("unfinished previews stay pending and completed records require an image", () => {
  const pending = taskResult({
    id: "a",
    finished_at: null,
    response: {
      success: true,
      data: [{ image_url: "https://example.com/preview.png" }],
    },
  });
  assert.equal(pending.status, "processing");
  assert.equal(pending.data, null);
  const noImage = taskResult({
    id: "a",
    finished_at: 1,
    response: {
      success: true,
      data: [{ audio_url: "https://example.com/a.mp3" }],
    },
  });
  assert.equal(noImage.status, "failed");
  assert.equal(noImage.error.code, "missing_image");
  const nested = taskResult({
    id: "a",
    finished_at: 1,
    response: {
      success: true,
      data: [{ metadata: { image_url: "https://example.com/thumbnail.png" } }],
    },
  });
  assert.equal(nested.status, "failed");
  const base64 = taskResult({
    id: "a",
    finished_at: 1,
    response: { success: true, data: [{ b64_json: "abc", z_index: 2 }] },
  });
  assert.equal(base64.status, "succeeded");
  assert.equal(base64.data[0].z_index, 2);
});

test("task lookup rejects wrong outer, inner and duplicate batch identities", async () => {
  for (const [parameters, response] of [
    [{ operation: "get", taskId: "requested" }, { id: "other" }],
    [
      { operation: "get", taskId: "requested" },
      { id: "requested", response: { task_id: "other" } },
    ],
    [
      { operation: "getMany", taskIds: "a,b" },
      { items: [{ id: "a" }, { id: "a" }] },
    ],
  ]) {
    const ctx = context({ resource: "task", ...parameters }, [response]);
    await assert.rejects(node.execute.call(ctx), /different|duplicate/i);
    assert.equal(ctx.calls.length, 1);
  }
});

test("v1.1 offers size and response format as Options with v1 request parity", async () => {
  const { NodeHelpers } = require("n8n-workflow");
  const description = node.description;
  const { size, responseFormat, ...input } = create;
  const selected = { size: "4K", responseFormat: "b64_json" };
  for (const typeVersion of [1, 1.1]) {
    const visible = description.properties.filter((prop) =>
      NodeHelpers.displayParameter(input, prop, { typeVersion }, description),
    );
    const collection = visible.find((prop) => prop.name === "options");
    const fields = collection.options.filter((prop) =>
      NodeHelpers.displayParameter(
        {},
        prop,
        { typeVersion },
        description,
        input,
      ),
    );
    for (const key of ["size", "responseFormat"]) {
      assert.equal(
        visible.some((prop) => prop.name === key),
        typeVersion === 1,
      );
      assert.equal(
        fields.some((prop) => prop.name === key),
        typeVersion === 1.1,
      );
    }
  }
  const response = [{ task_id: "task-1" }];
  const old = context({ ...input, ...selected }, response);
  const current = context({ ...input, options: selected }, response, {
    typeVersion: 1.1,
  });
  const defaults = context(input, response, { typeVersion: 1.1 });
  for (const ctx of [old, current, defaults]) await node.execute.call(ctx);
  assert.deepEqual(current.calls, old.calls);
  assert.equal(current.calls[0].body.size, selected.size);
  assert.equal(current.calls[0].body.response_format, selected.responseFormat);
  assert.equal(defaults.calls[0].body.size, size);
  assert.equal(defaults.calls[0].body.response_format, responseFormat);
});

test("the six published models are selectable for generation and the three layer models for decomposition", () => {
  const { NodeHelpers } = require("n8n-workflow");
  const description = node.description;
  for (const typeVersion of [1, 1.1]) {
    for (const [operation, expected] of [
      ["generate", [PRO, LITE, V45, V40, V55, FLASH]],
      ["edit", [PRO, LITE, V45, V40, V55, FLASH]],
      ["decompose", [PRO, V55, FLASH]],
    ]) {
      const input = { resource: "image", operation };
      const model = description.properties.find(
        (prop) =>
          prop.name === "model" &&
          NodeHelpers.displayParameter(
            input,
            prop,
            { typeVersion },
            description,
          ),
      );
      assert.deepEqual(
        new Set(model.options.map((option) => option.value)),
        new Set(expected),
      );
    }
  }
});

test("5.5 and Flash generate and edit with explicit model IDs and valid references", async () => {
  for (const model of [V55, FLASH]) {
    const generated = await submitted({ model, size: "1.5K" });
    assert.equal(generated.model, model);
    assert.equal(generated.size, "1.5K");
    assert.equal(generated.async, true);
    const edited = await submitted({
      model,
      operation: "edit",
      imageUrls: "https://example.com/a.png",
      options: { outputFormat: "png", optimizePrompt: "standard" },
    });
    assert.deepEqual(edited.image, ["https://example.com/a.png"]);
    assert.equal(edited.output_format, "png");
    assert.deepEqual(edited.optimize_prompt_options, { mode: "standard" });
    for (const bad of [
      { model, size: "4K" },
      { model, sequential: true },
      { model, options: { webSearch: true } },
      { model, options: { optimizePrompt: "fast" } },
      {
        model,
        operation: "edit",
        imageUrls: Array(11).fill("https://example.com/a.png").join("\n"),
      },
    ])
      await invalid(bad);
  }
});

test("5.5 decomposition sends optional layer count and text recognition only when selected", async () => {
  const base = {
    operation: "decompose",
    model: V55,
    prompt: "",
    imageUrls: "https://example.com/a.png",
    size: "auto",
  };
  const body = await submitted({
    ...base,
    layerOptions: { maxImages: 100, textRecognition: true },
  });
  assert.equal(body.layer_decomposition, true);
  assert.equal(body.response_format, "url");
  assert.equal("prompt" in body, false);
  assert.deepEqual(body.layer_decomposition_options, {
    max_images: 100,
    text_recognition: true,
  });
  for (const forbidden of [
    "sequential_image_generation",
    "stream",
    "tools",
    "background",
  ])
    assert.equal(forbidden in body, false);
  assert.equal("layer_decomposition_options" in (await submitted(base)), false);
  for (const layerOptions of [
    { maxImages: 1 },
    { maxImages: 101 },
    { maxImages: 2.5 },
    { textRecognition: "true" },
  ])
    await invalid({ ...base, layerOptions });
});

test("5.5 decomposition controls appear only for that model and work in node version 1.1", async () => {
  const { NodeHelpers } = require("n8n-workflow");
  const property = node.description.properties.find(
    (prop) => prop.name === "layerOptions",
  );
  for (const [operation, model, expected] of [
    ["decompose", V55, true],
    ["decompose", FLASH, false],
    ["generate", V55, false],
  ]) {
    assert.equal(
      NodeHelpers.displayParameter(
        { resource: "image", operation, model },
        property,
        { typeVersion: 1.1 },
        node.description,
      ),
      expected,
    );
  }
  const ctx = context(
    {
      resource: "image",
      operation: "decompose",
      model: V55,
      imageUrls: "https://example.com/a.png",
      layerOptions: { maxImages: 2, textRecognition: false },
      options: { size: "auto" },
    },
    [{ task_id: "task-55" }],
    { typeVersion: 1.1 },
  );
  await node.execute.call(ctx);
  assert.deepEqual(ctx.calls[0].body.layer_decomposition_options, {
    max_images: 2,
    text_recognition: false,
  });
  assert.equal(ctx.calls[0].body.size, "auto");
});

test("5.5 and Flash decomposition require one input and URL output", async () => {
  for (const model of [V55, FLASH]) {
    const base = {
      operation: "decompose",
      model,
      prompt: "",
      imageUrls: "https://example.com/a.png",
      size: "auto",
    };
    const body = await submitted(base);
    assert.equal(body.model, model);
    assert.equal(body.layer_decomposition, true);
    assert.equal(body.response_format, "url");
    await invalid({ ...base, responseFormat: "b64_json" }, /URL/i);
    await invalid(
      {
        ...base,
        imageUrls: "https://example.com/a.png\nhttps://example.com/b.png",
      },
      /1 to 1/,
    );
  }
});

test("background rules follow each model without forcing a reference on 5.5", async () => {
  const transparent = await submitted({
    model: V55,
    options: { background: "transparent" },
  });
  assert.equal(transparent.background, "transparent");
  assert.equal("image" in transparent, false);
  assert.equal("output_format" in transparent, false);
  assert.equal(
    (await submitted({ model: V55, options: { background: "auto" } }))
      .background,
    "auto",
  );
  assert.equal(
    (await submitted({ model: FLASH, options: { background: "opaque" } }))
      .background,
    "opaque",
  );
  await invalid(
    {
      model: V55,
      options: { background: "transparent", outputFormat: "jpeg" },
    },
    /PNG/i,
  );
  await invalid(
    {
      model: FLASH,
      options: { background: "transparent", outputFormat: "png" },
    },
    /one|exactly/i,
  );
  await invalid(
    {
      model: PRO,
      operation: "edit",
      imageUrls: "https://example.com/a.png\nhttps://example.com/b.png",
      options: { background: "opaque" },
    },
    /one|exactly/i,
  );
});

test("completed task results retain layer OCR metadata, usage and tools", () => {
  const layers = [
    {
      image_url: "https://example.com/layer.png",
      z_index: 1,
      bounding_box: { absolute: [1, 2, 3, 4] },
      text_recognition: { text: "Hello" },
    },
  ];
  const usage = { generated_images: 1 };
  const tools = [{ type: "web_search" }];
  const result = taskResult({
    id: "a",
    finished_at: 1,
    response: { success: true, data: layers, usage, tools },
  });
  assert.equal(result.successful, true);
  assert.deepEqual(result.data, layers);
  assert.deepEqual(result.usage, usage);
  assert.deepEqual(result.tools, tools);
});

test("batch lookups reject missing and duplicate IDs rather than silently omit tasks", async () => {
  for (const items of [[], [{ id: "a" }], [{ id: "a" }, null]]) {
    const ctx = context(
      { resource: "task", operation: "getMany", taskIds: "a,b" },
      [{ items }],
    );
    await assert.rejects(node.execute.call(ctx), /not found/i);
    assert.equal(ctx.calls.length, 1);
  }
  const duplicate = context({
    resource: "task",
    operation: "getMany",
    taskIds: "a,a",
  });
  await assert.rejects(node.execute.call(duplicate), /duplicate/i);
  assert.equal(duplicate.calls.length, 0);
  const reordered = context(
    { resource: "task", operation: "getMany", taskIds: "a,b" },
    [{ items: [{ id: "b" }, { id: "a" }] }],
  );
  const [out] = await node.execute.call(reordered);
  assert.deepEqual(
    out.map((item) => item.json.taskId),
    ["b", "a"],
  );
});
