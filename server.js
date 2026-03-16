const express = require("express");
const bodyParser = require("body-parser");
const { exec } = require("child_process");
const fs = require("fs");
const fsp = require("fs").promises;
const path = require("path");
const { v4: uuidv4 } = require("uuid");
const sharp = require("sharp");
const { spawn } = require("child_process");

const app = express();

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "public/views"));

app.use(express.static("public"));
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());

const IMAGE_DIR = path.join(__dirname, 'templates/assets');
const THUMB_DIR = path.join(__dirname, 'public/assets/thumbnails');
const counterFilePath = path.join(__dirname, 'data', 'proposal_counter.txt');

const docDefaults = {
  corporate: true,
  quote: true,
  title: "New Web App",
  author: "John Doe",
  imgpath: "assets/business/business.jpg",
};

// Helper to generate session-specific file paths
function getSessionFilePath(sessionId, name, extension) {
  const tmpDir = path.resolve(__dirname, "tmp");
  return path.join(tmpDir, `${sessionId}${name}.${extension}`);
}

app.get("/", (req, res) => {
  res.render("form");
});

app.post("/generate-pdf", async (req, res) => {
  const sessionId = uuidv4();

  try {
    const proposalJson = buildStructuredJSON(req.body);
    console.log("Structured Proposal JSON:", JSON.stringify(proposalJson, null, 2));

    const typstData = mapProposalJsonToTypstData(proposalJson);
    console.log("Mapped Typst Data:", JSON.stringify(typstData, null, 2));

    await renderTypstPdf({
      sessionId,
      typstData: proposalJson,
      res
    });
  } catch (err) {
    console.error("Error processing PDF generation:", err);
    res.status(500).send("Failed to process PDF generation.");
  }
});

//app.post("/generate-pdf", async (req, res) => {
//  const d = new Date();
//  const sessionId = uuidv4(); // Use `userId` from the form or create a new one
//  const filledTemplatePath = getSessionFilePath(sessionId, "filled", "typ");
//  const outputPdfPath = getSessionFilePath(sessionId, "output", "pdf");
//  const docForm = { ...docDefaults, ...req.body };
//  const appRoot = process.cwd();
//
//  // Boolean conversion
//  docForm.quoteBool = !!docForm.quoteBool;
//  docForm.summaryBool = !!docForm.summaryBool;
//  docForm.equipBool = !!docForm.equipBool;
//  docForm.serviceBool = !!docForm.serviceBool;
//  docForm.lumpBool = !!docForm.lumpBool;
//  docForm.sovBool = !!docForm.sovBool;
//  docForm.off52 = !!docForm.off52;
//  docForm.fac126 = !!docForm.fac126;
//  docForm.gsa71 = !!docForm.gsa71;
//  docForm.gsa84 = !!docForm.gsa84;
//  docForm.mhec = !!docForm.mhec;
//  docForm.ny = !!docForm.ny;
//
//  const match = docForm.imgpath.match(/assets\/([^/]+)\//);
//  //const category = match ? match[1] : 'default';
//  const category = req.body['img-category'];
//
//  // Handle image paths
//  docForm.cornerimg = `assets/${category}/${category}.svg`;
//  docForm.imgcategory = category;
//
//  // Handle dynamic sections
//  if (req.body.equip && Object.keys(req.body.equip).length > 0) {
//    docForm.equip = convertJsonToTypstDict(req.body.equip);
//  } else {
//    docForm.equip = "()";
//  }
//  //docForm.equip = convertJsonToTypstDict(equipSpec)
//
//  if (req.body.summary && Object.keys(req.body.summary).length > 0) {
//    docForm.summary = convertJsonToTypstDict(req.body.summary);
//  } else {
//    docForm.summary = "()";
//  }
//
//  if (req.body.invest && Object.keys(req.body.invest).length > 0) {
//    docForm.invest = convertJsonToTypstDict(req.body.invest);
//  } else {
//    docForm.invest = "()";
//  }
//
//  if (docForm.imgpath.startsWith('templates/')) {
//    docForm.imgpath = docForm.imgpath.replace(/^templates\//, '');
//  }
//
//  docForm.proposal = req.body.proposal;
//
//  console.log("[" + d.toISOString() + "] " + "Processed Data:", JSON.stringify(docForm, null, 2));
//
//  try {
//    // Load and process the Typst template
//    const templatePath = path.resolve(__dirname, "doc.typ");
//    let template = await fsp.readFile(templatePath, "utf8");
//
//    // Replace the placeholder with dynamic data
//    for (const [key, value] of Object.entries(docForm)) {
//      const placeholder = "$" + key + "$";
//
//      const allowRaw = ["summary", "equip", "invest"].includes(key) || key.match(/Text$/);
//
//      if (typeof value === "boolean") {
//        template = template.replace(placeholder, value);
//      } else if (typeof value === "string") {
//        if (isTypstDictionaryString(value)) {
//          template = template.replace(
//            placeholder,
//            removeOuterQuotesIfWrapped(value),
//          );
//        } else {
//          //template = template.replace(placeholder, '"' + value + '"');
//          template = template.replace(
//            placeholder,
//            allowRaw ? value: `"${value}"`
//          );
//        }
//      } else {
//        template = template.replace(placeholder, value);
//      }
//    }
//
//    // Save the filled Typst template
//    await fsp.writeFile(filledTemplatePath, template);
//
//    // Compile the Typst template into a PDF
//    const command = `typst compile --root ${appRoot} ${filledTemplatePath} ${outputPdfPath}`;
//    await new Promise((resolve, reject) => {
//      exec(command, (err, stdout, stderr) => {
//        if (err) {
//          console.error("Error generating PDF:", stderr);
//          reject(stderr);
//        } else {
//          console.log("PDF generated successfully:", stdout);
//          resolve();
//        }
//      });
//    });
//
//    const sanitizedTitle = `${(docForm.title || "generated")
//    .replace(/[^a-zA-Z0-9-_]/g, "_") // Replace unsafe characters with underscores
//    .substring(0, 50)}`; // Limit length to 50 characters
//    const filename = encodeURIComponent(`${sanitizedTitle}.pdf`);
//
//    res.download(outputPdfPath, filename, (err) => {
//      if (err) {
//        console.error("Download error:", err);
//        res.status(500).send("Failed to send PDF");
//      }
//    });
// 
//    // Clean up temporary files after a delay
//    setTimeout(async () => {
//      try {
//        await fsp.unlink(filledTemplatePath);
//        await fsp.unlink(outputPdfPath);
//      } catch (err) {
//        console.warn(`Error cleaning up temp files: ${err.message}`);
//      }
//    }, 60000); // Clean up after 60 seconds
//  } catch (err) {
//    console.error("Error processing PDF generation:", err);
//    res.status(500).send("Failed to process PDF generation.");
//  }
//});

app.post("/generate-json", (req, res) => {
  const docForm = req.body;

  try {
    // Save JSON to a file
    const jsonPath = path.resolve(__dirname, "form-data.json");
    fs.writeFileSync(jsonPath, JSON.stringify(docForm, null, 2));

    const sanitizedTitle = `${(docForm.title || "generated")
    .replace(/[^a-zA-Z0-9-_]/g, "_") // Replace unsafe characters with underscores
    .substring(0, 50)}`; // Limit length to 50 characters
    const filename = encodeURIComponent(`${sanitizedTitle}.json`);

    res.download(jsonPath, filename, (err) => {
      if (err) {
        console.error("Download error:", err);
        res.status(500).send("Failed to send JSON");
      }
    });
  } catch (err) {
    console.error("Error generating JSON:", err);
    res.status(500).send("Failed to generate JSON.");
  }
});

function buildStructuredJSON(body) {
  console.log("Body before buildStructuredJSON: ", body)
  const summaryBlocks = buildSummaryBlocks(body);
  const equipmentGroups = buildEquipmentGroups(body);
  const investmentGroups = buildInvestmentGroups(body);

  return {
    meta: {
      proposalNumber: body.proposal,
      title: body.title || "New Web App",
      author: body.author || "John Doe",
      corporate: !!body.corporate,
      quote: !!body.quote
    },
    customer: {
      name: body.customer || "",
      phone: {
        cell: body.cell || "",
        extension: body.extension || ""
      },
      address: {
        street: body.address || "",
        city: body.city || "",
        state: body.state || "",
        zip: body.zip || ""
      }
    },
    branding: {
      coverImage: {
        path: body.imgpath || "assets/business/business.jpg",
        category: body["img-category"] || ""
      },
      cornerImage: getCornerImage(body["img-category"] || body.imgcategory)
    },
    contracts: {
      mhec: !!body.mhec,
      off52: !!body.off52,
      fac126: !!body.fac126,
      gsa71: !!body.gsa71,
      gsa84: !!body.gsa84,
      ny: !!body.ny
    },
    sections: {
      quote: {
        enabled: !!body.quoteBool
      },
      summary: {
        enabled: !!body.summaryBool,
        blocks: summaryBlocks
      },
      equipment: {
        enabled: !!body.equipBool,
        groups: equipmentGroups
      },
      investment: {
        enabled: !!body.quoteBool,
        groups: investmentGroups
      },
      service: {
        enabled: !!body.serviceBool,
        carriageCount: Number(body.quantity || 0),
        costPerCarriage: Number(body.carriage || 0)
      },
      schedOfValues: {
        enabled: !!body.sovBool
      },
      lumpSum: {
        enabled: !!body.lumpBool
      }
    }
  };
}

function mapProposalJsonToTypstData(proposal) {
  const category = proposal.branding.coverImage.category || "business";
  const imgpath = proposal.branding.coverImage.path.startsWith("templates/")
    ? proposal.branding.coverImage.path.replace(/^templates\//, "")
    : proposal.branding.coverImage.path;

  return {
    corporate: proposal.meta.corporate,
    quote: proposal.meta.quote,
    title: proposal.meta.title,
    author: proposal.meta.author,
    proposal: proposal.meta.proposalNumber,

    customer: proposal.customer.name,
    cell: proposal.customer.phone.cell,
    extension: proposal.customer.phone.extension,
    address: proposal.customer.address.street,
    city: proposal.customer.address.city,
    state: proposal.customer.address.state,
    zip: proposal.customer.address.zip,

    imgpath,
    imgcategory: category,
    //cornerimg: `assets/${category}/${category}.svg`,
    cornerimg: proposal.branding.cornerImage,

    quoteBool: proposal.sections.quote.enabled,
    summaryBool: proposal.sections.summary.enabled,
    equipBool: proposal.sections.equipment.enabled,
    serviceBool: proposal.sections.service.enabled,
    lumpBool: proposal.sections.lumpSum.enabled,
    sovBool: proposal.sections.schedOfValues.enabled,

    mhec: proposal.contracts.mhec,
    off52: proposal.contracts.off52,
    fac126: proposal.contracts.fac126,
    gsa71: proposal.contracts.gsa71,
    gsa84: proposal.contracts.gsa84,
    ny: proposal.contracts.ny,

    quantity: proposal.sections.service.carriageCount,
    carriage: proposal.sections.service.costPerCarriage,

    summary: buildTypstSummary(proposal.sections.summary),
    equip: buildTypstEquipment(proposal.sections.equipment),
    invest: buildTypstInvestment(proposal.sections.investment)
  };
}

function buildEquipmentGroups(body) {
  if (body.equip && typeof body.equip === "object" && !Array.isArray(body.equip)) {
    return Object.entries(body.equip).map(([name, value]) => ({
      name,
      newPage: !!value?.newPage,
      items: Array.isArray(value?.items) ? value.items : []
    }));
  }

  if (body.equipRoomName || body.equipItem) {
    return [
      {
        name: body.equipRoomName || "",
        newPage: false,
        items: body.equipItem ? [body.equipItem] : []
      }
    ];
  }

  return [];
}

function buildInvestmentGroups(body) {
  if (body.invest && typeof body.invest === "object" && !Array.isArray(body.invest)) {
    return Object.entries(body.invest).map(([title, value]) => ({
      title,
      items: Array.isArray(value?.items) ? value.items : [],
      price: Number(value?.price || 0)
    }));
  }

  if (body.investPrice) {
    return [
      {
        title: "Investment",
        items: [],
        price: Number(body.investPrice || 0)
      }
    ];
  }

  return [];
}

function buildSummaryBlocks(body) {
  if (body.summary && typeof body.summary === "object" && !Array.isArray(body.summary)) {
    return Object.entries(body.summary).map(([heading, value]) => {
      if (Array.isArray(value)) {
        return {
          heading,
          mode: "items",
          items: value.filter(v => typeof v === "string" && v.trim())
        };
      }

      if (typeof value === "string" && value.trim()) {
        return {
          heading,
          mode: "paragraph",
          paragraph: value
        };
      }

      return null;
    }).filter(Boolean);
  }

  return [];
}

//function buildSummaryBlocks(body) {
//  if (body.summary && typeof body.summary === "object" && !Array.isArray(body.summary)) {
//    return Object.entries(body.summary).map(([heading, value]) => ({
//      heading,
//      paragraphs: Array.isArray(value)
//        ? value
//        : Array.isArray(value?.items)
//          ? value.items
//          : []
//    }));
//  }
//
//  if (body.summarySectionName || body.ObjectiveText) {
//    return [
//      {
//        heading: body.summarySectionName || "Project Background",
//        paragraphs: body.ObjectiveText ? [body.ObjectiveText] : []
//      }
//    ];
//  }
//
//  return [];
//}

function buildTypstEquipment(equipmentSection) {
  if (
    !equipmentSection ||
    !equipmentSection.enabled ||
    !Array.isArray(equipmentSection.groups) ||
    equipmentSection.groups.length === 0
  ) {
    return "()";
  }

  const obj = {};

  for (const group of equipmentSection.groups) {
    if (!group || !group.name) continue;

    obj[group.name] = {
      items: Array.isArray(group.items) ? group.items : [],
      newPage: !!group.newPage
    };
  }

  if (Object.keys(obj).length === 0) {
    return "()";
  }

  return convertJsonToTypstDict(obj);
}

function buildTypstInvestment(investmentSection) {
  if (
    !investmentSection ||
    !investmentSection.enabled ||
    !Array.isArray(investmentSection.groups) ||
    investmentSection.groups.length === 0
  ) {
    return "()";
  }

  const obj = {};

  for (const group of investmentSection.groups) {
    if (!group || !group.title) continue;

    obj[group.title] = {
      items: Array.isArray(group.items) ? group.items : [],
      price: Number(group.price || 0)
    };
  }

  if (Object.keys(obj).length === 0) {
    return "()";
  }

  return convertJsonToTypstDict(obj);
}

function buildTypstSummary(summarySection) {
  if (
    !summarySection ||
    !summarySection.enabled ||
    !Array.isArray(summarySection.blocks) ||
    summarySection.blocks.length === 0
  ) {
    return "()";
  }

  const obj = {};

  for (const block of summarySection.blocks) {
    if (!block?.heading) continue;

    if (block.mode === "items") {
      obj[block.heading] = Array.isArray(block.items) ? block.items : [];
    } else if (block.mode === "paragraph") {
      obj[block.heading] = typeof block.paragraph === "string" ? block.paragraph : "";
    }
  }

  if (Object.keys(obj).length === 0) {
    return "()";
  }

  return convertJsonToTypstDict(obj);
}

//function buildTypstSummary(summarySection) {
//  if (
//    !summarySection ||
//    !summarySection.enabled ||
//    !Array.isArray(summarySection.blocks) ||
//    summarySection.blocks.length === 0
//  ) {
//    return "()";
//  }
//
//  const obj = {};
//
//  for (const block of summarySection.blocks) {
//    if (!block || !block.heading) continue;
//    obj[block.heading] = Array.isArray(block.paragraphs) ? block.paragraphs : [];
//  }
//
//  if (Object.keys(obj).length === 0) {
//    return "()";
//  }
//
//  return convertJsonToTypstDict(obj);
//}

//async function renderTypstPdf({ sessionId, typstData, res }) {
//  const templatePath = path.join(__dirname, "doc.typ");
//
//  const tempTypPath = path.join(__dirname, `tmp-${sessionId}.typ`);
//  const tempPdfPath = path.join(__dirname, `tmp-${sessionId}.pdf`);
//
//  // read template
//  let template = fs.readFileSync(templatePath, "utf8");
//
//  // replace placeholders
//  for (const [key, value] of Object.entries(typstData)) {
//    const placeholder = new RegExp(`\\$${key}\\$`, "g");
//
//    template = template.replace(
//      placeholder,
//      typeof value === "string" ? value : String(value)
//    );
//  }
//
//  // write generated typst file
//  fs.writeFileSync(tempTypPath, template);
//
//  // compile typst
//  //await execAsync(
//  //  `typst compile --root ${__dirname} ${tempTypPath} ${tempPdfPath}`
//  //);
//
//  exec(`typst compile --root ${__dirname} ${tempTypPath} ${tempPdfPath}`, (err, stdout, stderr) => {
//    if (err) {
//      console.error(err);
//      return res.status(500).send("Typst compile failed");
//    }
//
//    res.download(tempPdfPath);
//  });
//
//  // send PDF
//  //res.download(tempPdfPath, err => {
//  //  fs.unlinkSync(tempTypPath);
//  //  fs.unlinkSync(tempPdfPath);
//  //});
//}

async function renderTypstPdf( { sessionId, typstData, res }) {
  const filledTemplatePath = getSessionFilePath(sessionId, "filled", "typ");
  const outputPdfPath = getSessionFilePath(sessionId, "output", "pdf");
  //const docForm = { ...docDefaults, ...req.body };
  const appRoot = process.cwd();

  // Load and process the Typst template
  const templatePath = path.resolve(__dirname, "doc.typ");
  //let template = await fsp.readFile(templatePath, "utf8");

  //// Replace the placeholder with dynamic data
  //for (const [key, value] of Object.entries(typstData)) {
  //  const placeholder = "$" + key + "$";

  //  const allowRaw = ["summary", "equip", "invest"].includes(key) || key.match(/Text$/);

  //  if (typeof value === "boolean") {
  //    template = template.replace(placeholder, value);
  //  } else if (typeof value === "string") {
  //    if (isTypstDictionaryString(value)) {
  //      template = template.replace(
  //        placeholder,
  //        removeOuterQuotesIfWrapped(value),
  //      );
  //    } else {
  //      //template = template.replace(placeholder, '"' + value + '"');
  //      template = template.replace(
  //        placeholder,
  //        allowRaw ? value: `"${value}"`
  //      );
  //    }
  //  } else {
  //    template = template.replace(placeholder, value);
  //  }
  //}

  //// Save the filled Typst template
  //await fsp.writeFile(filledTemplatePath, template);

  // Compile the Typst template into a PDF
  //const command = `typst compile --root ${appRoot} ${filledTemplatePath} ${outputPdfPath}`;
  const jsonTypst = JSON.stringify(typstData)
  console.log("Typst data in rederTypstPDF: ", jsonTypst);
  //const command = `typst compile --root ${appRoot} --input proposal=${jsonTypst} ${templatePath} ${outputPdfPath}`;
  //await new Promise((resolve, reject) => {
  //  exec(command, (err, stdout, stderr) => {
  //    if (err) {
  //      console.error("Error generating PDF:", stderr);
  //      reject(stderr);
  //    } else {
  //      console.log("PDF generated successfully:", stdout);
  //      resolve();
  //    }
  //  });
  //});
  
  await new Promise((resolve, reject) => {
    const proc = spawn("typst", [
      "compile",
      "--root",
      appRoot,
      "--input",
      `proposal=${jsonTypst}`,
      templatePath,
      outputPdfPath,
    ]);

    let stdout = "";
    let stderr = "";

    proc.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });

    proc.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    proc.on("close", (code) => {
      if (code === 0) {
        console.log("PDF generated successfully:", stdout);
        resolve();
      } else {
        console.error("Error generating PDF:", stderr);
        reject(new Error(stderr || `Typst exited with code ${code}`));
      }
    });
  });

  const sanitizedTitle = `${(typstData.title || "generated")
  .replace(/[^a-zA-Z0-9-_]/g, "_") // Replace unsafe characters with underscores
  .substring(0, 50)}`; // Limit length to 50 characters
  const filename = encodeURIComponent(`${sanitizedTitle}.pdf`);

  res.download(outputPdfPath, filename, (err) => {
    if (err) {
      console.error("Download error:", err);
      res.status(500).send("Failed to send PDF");
    }
  });

  // Clean up temporary files after a delay
  setTimeout(async () => {
    try {
      await fsp.unlink(filledTemplatePath);
      await fsp.unlink(outputPdfPath);
    } catch (err) {
      console.warn(`Error cleaning up temp files: ${err.message}`);
    }
  }, 60000); // Clean up after 60 seconds
}

function getCornerImage(category) {
  if (!category) return "";

  return `assets/${category}/${category}.svg`;
}

function removeOuterQuotesIfWrapped(str) {
  const regex = /^"\(.*\)"$/; // Matches strings with outer quotes and parentheses inside
  if (regex.test(str)) {
    // Remove the first and last characters (the outer quotes)
    return str.slice(1, -1);
  }
  return str; // Return the original string if the condition is not met
}

function isTypstDictionaryString(value) {
  // Check if the string starts and ends with parentheses and is dictionary-like
  return (
    typeof value === "string" &&
      value.trim().startsWith("(") &&
      value.trim().endsWith(")")
  );
}

/*function escapeTypstString(str) {
  return str
    .replace(/"/g, '\\"')
    .replace(/\$/g, '\\$')
    .replace(/\@/g, '\\@')
    .replace(/\#/g, '\\#')
    .replace(/{/g, '\\{').replace(/}/g, '\\}')
    .replace(/(?<!\*)\*(?!\*)/g, '\\*');
}*/

// Escapes lone asterisks while preserving Typst bold spans *...*.
// Also respects user-escaped \* so it doesn't get double-escaped.
function escapeTypstString(str) {
  // 1) Temporarily protect real bold spans so we don't touch their asterisks.
  //    We only match unescaped *...* on a single line.
  const kept = [];
  const protectedStr = str.replace(/(?<!\\)\*([^*\n]+?)(?<!\\)\*/g, (m) => {
    kept.push(m);
    return `<<BOLD${kept.length - 1}>>`; // human-readable placeholder
  });

  // 2) Escape any remaining unescaped * so they render literally.
  //    Negative lookbehind so \* stays \* (no double-escape).
  let escaped = protectedStr.replace(/(?<!\\)\*/g, '\\*');

  // 3) Restore the real bold spans.
  escaped = escaped.replace(/<<BOLD(\d+)>>/g, (_, i) => kept[i]);

  // 4) Keep your other Typst escaping rules.
  return escaped
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\$/g, '\\$')
    .replace(/@/g, '\\@')
    .replace(/#/g, '\\#')
    .replace(/{/g, '\\{')
    .replace(/}/g, '\\}');
}

function normalizeKey(k) {
  k = String(k).trim();
  // Strip *all* wrapping quote layers
  while (k.length >= 2 && k.startsWith('"') && k.endsWith('"')) {
    k = k.slice(1, -1).trim();
  }
  return k;
}

function convertJsonToTypstDict(jsonObject) {
  const formatKey = (k) => `"${escapeTypstString(normalizeKey(k))}"`;

  const formatValue = (value) => {
    if (Array.isArray(value)) {
      /*// Convert arrays to Typst tuple format with parentheses
            return `(${value.map(formatValue).join(", ")})`;*/
      if (value.length === 1) {
        // Ensure single-item arrays are treated as tuples with a trailing comma
        return `(${formatValue(value[0])}, )`;
      } else {
        return `(${value.map(formatValue).join(", ")})`;
      }
    } else if (typeof value === "string") {
      // Wrap strings in double quotes
      return `"${escapeTypstString(value)}"`;
    } else if (typeof value === "number") {
      // Keep numbers as-is
      return `"${value}"`;
    } else if (typeof value === "boolean") {
      // Convert booleans to true/false strings
      return value ? "true" : "false";
    } else if (typeof value === "object" && value !== null) {
      // Handle nested objects
      let nestedDict = "(";
      for (const [nestedKey, nestedValue] of Object.entries(value)) {
        nestedDict += `${formatKey(nestedKey)}: ${formatValue(nestedValue)}, `;
      }
      return nestedDict.slice(0, -2) + ")";
    } else if (value === null || value === undefined) {
      // Handle null or undefined explicitly
      return `""`;
    } else {
      throw new Error(
        `Unsupported value type in JSON: ${typeof value} | Value: ${value}`,
      );
    }
  };

  let typstDict = "(";
  for (const [key, value] of Object.entries(jsonObject)) {
    if (value !== undefined && value !== null) {
      typstDict += `${formatKey(key)}: ${formatValue(value)}, `;
    }
  }
  return typstDict.slice(0, -2) + ")";
}

async function getNextProposalCounter() {
  try {
    const current = await fsp.readFile(counterFilePath, 'utf8');
    const next = parseInt(current, 10) + 1;
    const formatted = `DONN-${String(next).padStart(6, '0')}`;
    await fsp.writeFile(counterFilePath, next.toString());
    return formatted;
  } catch (err) {
    console.error("Failed to read or update proposal counter:", err);
    return "DONN-XXXXXX";
  }
}

// Serve static files if needed (e.g., for testing thumbnails)
app.use('/thumbnails', express.static(path.join(THUMB_DIR)));

// API route to list image paths
app.get('/api/images', async (req, res) => {
  const category = req.query.category;
  if (!category) return res.status(400).json({ error: 'Category is required.' });

  const srcDir = path.join(IMAGE_DIR, category);
  const destDir = path.join(THUMB_DIR, category);

  try {
    await fsp.mkdir(destDir, { recursive: true });

    const files = (await fsp.readdir(srcDir))
    .filter(file => /\.(jpg|jpeg)$/i.test(file));

    const thumbs = await Promise.all(files.map(async file => {
      const srcPath = path.join(srcDir, file);
      const thumbPath = path.join(destDir, file);

      // Resize only if it doesn't exist
      if (!fs.existsSync(thumbPath)) {
        await sharp(srcPath)
        .resize({
          height: 380,
          fit: sharp.fit.inside,
        }) // consistent thumbnail size
        .toFile(thumbPath);
      }

      return {
        full: `/templates/assets/${category}/${file}`,
        thumb: `/thumbnails/${category}/${file}`,
        name: file
      };
    }));

    res.json(thumbs);
  } catch (err) {
    console.error('Error generating thumbnails:', err);
    res.status(500).json({ error: 'Could not process images.' });
  }
});

app.get('/next-proposal-id', async (req, res) => {
  const proposalId = await getNextProposalCounter();
  res.json({ proposalId });
});

// Start the server
const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
