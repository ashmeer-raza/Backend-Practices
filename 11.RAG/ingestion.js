import { PDFParse } from "pdf-parse";
import fs from "fs/promises";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { CohereEmbeddings } from "@langchain/cohere";
import { Pinecone } from "@pinecone-database/pinecone";
import dotenv from "dotenv";
dotenv.config();

const parser = new PDFParse({
  data: await fs.readFile("./story.pdf"),
});

// –––––––––––––––––––––––––– Extract all the text from pdf file –––––––––––––––––––––––––
const text = (await parser.getText({ pageJoiner: "" })).text;
console.log(text);

// Split text into chuks
const splitter = new RecursiveCharacterTextSplitter({
  chunkSize: 500,
  chunkOverlap: 100,
});

const chunks = await splitter.splitText(text);

// –––––––––––––––––––––––––– Create embeddings for each chunk –––––––––––––––––––––––––

const embeddings = new CohereEmbeddings({
  apiKey: process.env.COHERE_API_KEY,
  model: "embed-v5.0-fast",
});

const vectors = await embeddings.embedDocuments(chunks);

// INITAIZE PINECONE CLIENT

const pinecone = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });

const index = pinecone.index("rag");

await index.documents.upsert({
  documents: vectors.map((vector, i) => ({
    _id: `chunk-${i}`,
    embedding: vector,
    content: chunks[i],
  })),
});
