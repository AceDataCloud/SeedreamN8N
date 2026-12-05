import type { INodeProperties } from "n8n-workflow";
const size: INodeProperties = {
  displayName: "Size",
  name: "size",
  type: "string",
  default: "2K",
  description:
    "5.5, 5.0 Pro and Flash: 1K/1.5K/2K; Lite: 2K/3K/4K; 4.5: 2K/4K; 4.0: 1K/2K/4K. Exact WIDTHxHEIGHT is supported outside decomposition; decomposition also supports auto.",
};

const responseFormat: INodeProperties = {
  displayName: "Response Format",
  name: "responseFormat",
  type: "options",
  default: "url",
  options: [
    {
      name: "Image URL",
      value: "url",
    },
    {
      name: "Base64 JSON",
      value: "b64_json",
    },
  ],
};

export const properties: INodeProperties[] = [
  {
    displayName: "Resource",
    name: "resource",
    type: "options",
    default: "image",
    options: [
      {
        name: "Image",
        value: "image",
      },
      {
        name: "Task",
        value: "task",
      },
    ],
    noDataExpression: true,
  },
  {
    displayName: "Operation",
    name: "operation",
    type: "options",
    default: "generate",
    displayOptions: {
      show: {
        resource: ["image"],
      },
    },
    options: [
      {
        name: "Generate",
        value: "generate",
        description: "Create images from a prompt",
        action: "Generate an image",
      },
      {
        name: "Edit",
        value: "edit",
        description: "Edit or combine reference images",
        action: "Edit an image",
      },
      {
        name: "Decompose Layers",
        value: "decompose",
        description: "Separate an image into positioned PNG layers",
        action: "Decompose image layers",
      },
    ],
    noDataExpression: true,
  },
  {
    displayName: "Operation",
    name: "operation",
    type: "options",
    default: "get",
    displayOptions: {
      show: {
        resource: ["task"],
      },
    },
    options: [
      {
        name: "Get",
        value: "get",
        description: "Retrieve one task",
        action: "Get a task",
      },
      {
        name: "Get Many",
        value: "getMany",
        description: "Retrieve up to 50 specific task IDs",
        action: "Get many tasks",
      },
    ],
    noDataExpression: true,
  },
  {
    displayName: "Task ID",
    name: "taskId",
    type: "string",
    default: "",
    displayOptions: {
      show: {
        resource: ["task"],
        operation: ["get"],
      },
    },
    required: true,
  },
  {
    displayName: "Task IDs",
    name: "taskIds",
    type: "string",
    default: "",
    displayOptions: {
      show: {
        resource: ["task"],
        operation: ["getMany"],
      },
    },
    required: true,
    description: "Up to 50 task IDs, separated by commas or new lines",
  },
  {
    displayName: "Prompt",
    name: "prompt",
    type: "string",
    default: "",
    displayOptions: {
      show: {
        resource: ["image"],
        operation: ["generate", "edit"],
      },
    },
    required: true,
    typeOptions: {
      rows: 4,
    },
  },
  {
    displayName: "Prompt",
    name: "prompt",
    type: "string",
    default: "",
    displayOptions: {
      show: {
        resource: ["image"],
        operation: ["decompose"],
      },
    },
    typeOptions: {
      rows: 3,
    },
    description:
      "Optional description of elements to separate; leave empty for automatic decomposition",
  },
  {
    displayName: "Model",
    name: "model",
    type: "options",
    default: "doubao-seedream-5-0-lite-260128",
    displayOptions: {
      show: {
        resource: ["image"],
        operation: ["generate", "edit"],
      },
    },
    options: [
      {
        name: "Seedream 4.0",
        value: "doubao-seedream-4-0-250828",
      },
      {
        name: "Seedream 4.5",
        value: "doubao-seedream-4-5-251128",
      },
      {
        name: "Seedream 5.0 Flash",
        value: "doubao-seedream-5-0-flash-260915",
      },
      {
        name: "Seedream 5.0 Lite",
        value: "doubao-seedream-5-0-lite-260128",
      },
      {
        name: "Seedream 5.0 Pro",
        value: "doubao-seedream-5-0-pro-260628",
      },
      {
        name: "Seedream 5.5",
        value: "doubao-seedream-5-5-261028",
      },
    ],
  },
  {
    displayName: "Model",
    name: "model",
    type: "options",
    default: "doubao-seedream-5-0-pro-260628",
    displayOptions: {
      show: {
        resource: ["image"],
        operation: ["decompose"],
      },
    },
    options: [
      {
        name: "Seedream 5.0 Flash",
        value: "doubao-seedream-5-0-flash-260915",
      },
      {
        name: "Seedream 5.0 Pro",
        value: "doubao-seedream-5-0-pro-260628",
      },
      {
        name: "Seedream 5.5",
        value: "doubao-seedream-5-5-261028",
      },
    ],
  },
  {
    displayName: "Image URLs",
    name: "imageUrls",
    type: "string",
    default: "",
    displayOptions: {
      show: {
        resource: ["image"],
        operation: ["edit", "decompose"],
      },
    },
    required: true,
    typeOptions: {
      rows: 3,
    },
    description:
      "One URL or image data URI per line. 5.5, Pro and Flash editing: up to 10; Lite and 4.x: up to 14; decomposition: exactly one PNG/JPEG.",
  },
  {
    ...size,
    displayOptions: {
      show: {
        "@version": [1],
        resource: ["image"],
      },
    },
  },
  {
    displayName: "Generate Image Set",
    name: "sequential",
    type: "boolean",
    default: false,
    displayOptions: {
      show: {
        resource: ["image"],
        operation: ["generate", "edit"],
        model: [
          "doubao-seedream-5-0-lite-260128",
          "doubao-seedream-4-5-251128",
          "doubao-seedream-4-0-250828",
        ],
      },
    },
    description:
      "Whether to generate related images in one request; available on Lite and 4.x",
  },
  {
    displayName: "Maximum Images",
    name: "maxImages",
    type: "number",
    default: 2,
    displayOptions: {
      show: {
        resource: ["image"],
        sequential: [true],
        model: [
          "doubao-seedream-5-0-lite-260128",
          "doubao-seedream-4-5-251128",
          "doubao-seedream-4-0-250828",
        ],
      },
    },
    typeOptions: {
      minValue: 1,
      maxValue: 15,
      numberPrecision: 0,
    },
    description: "Reference images plus maximum output images cannot exceed 15",
  },
  {
    ...responseFormat,
    displayOptions: {
      show: {
        "@version": [1],
        resource: ["image"],
      },
    },
  },
  {
    displayName: "Options",
    name: "options",
    type: "collection",
    default: {},
    displayOptions: {
      show: {
        resource: ["image"],
      },
    },
    placeholder: "Add Option",
    options: [
      {
        displayName: "Background",
        name: "background",
        type: "options",
        default: "opaque",
        options: [
          {
            name: "Auto",
            value: "auto",
          },
          {
            name: "Opaque",
            value: "opaque",
          },
          {
            name: "Transparent",
            value: "transparent",
          },
        ],
        description:
          "5.5 supports auto, opaque or transparent output. Pro and Flash support opaque or transparent; transparent requires PNG output and one transparent PNG input for Pro/Flash.",
      },
      {
        displayName: "Callback URL",
        name: "callbackUrl",
        type: "string",
        default: "",
        description: "Optional public HTTPS webhook for the final result",
      },
      {
        displayName: "Output Format",
        name: "outputFormat",
        type: "options",
        default: "jpeg",
        options: [
          {
            name: "jpeg",
            value: "jpeg",
          },
          {
            name: "png",
            value: "png",
          },
        ],
        description: "5.5 and 5.0 models only; decomposition layers are PNG",
      },
      {
        displayName: "Prompt Optimization",
        name: "optimizePrompt",
        type: "options",
        default: "standard",
        options: [
          {
            name: "Standard",
            value: "standard",
          },
          {
            name: "Fast",
            value: "fast",
          },
        ],
        description: "5.5, Flash, Lite and 4.5 support standard only",
      },
      { ...responseFormat, displayOptions: { show: { "@version": [1.1] } } },
      { ...size, displayOptions: { show: { "@version": [1.1] } } },
      {
        displayName: "Watermark",
        name: "watermark",
        type: "boolean",
        default: true,
        description: "Whether to add an AI-generated watermark",
      },
      {
        displayName: "Web Search",
        name: "webSearch",
        type: "boolean",
        default: false,
        description:
          "Whether to enable web search; available on Seedream 5.0 Lite only",
      },
    ],
  },
  {
    displayName: "Decomposition Options",
    name: "layerOptions",
    type: "collection",
    default: {},
    displayOptions: {
      show: {
        resource: ["image"],
        operation: ["decompose"],
        model: ["doubao-seedream-5-5-261028"],
      },
    },
    placeholder: "Add Option",
    options: [
      {
        displayName: "Maximum Output Images",
        name: "maxImages",
        type: "number",
        default: 30,
        typeOptions: { minValue: 2, maxValue: 100, numberPrecision: 0 },
        description: "Maximum number of images including the base image",
      },
      {
        displayName: "Recognize Text",
        name: "textRecognition",
        type: "boolean",
        default: false,
        description:
          "Whether to include recognized text and styles for supported layers",
      },
    ],
  },
  {
    displayName: "Simplify",
    name: "simplify",
    type: "boolean",
    default: true,
    description:
      "Whether to return essential fields instead of the raw API response",
  },
];
