import 'dotenv/config';
import dns from "dns";
dns.setServers(["8.8.8.8", "1.1.1.1"]);
import express from "express";
import path from "path";
import helmet from "helmet";
import { MongoClient, ObjectId } from "mongodb";

console.log("Hello World");

const app = express();
const publicPath = path.resolve("public");

// Updated Helmet policy to allow Font Awesome & Google Fonts CDN

app.use(
  helmet.contentSecurityPolicy({
    directives: {
      defaultSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "blob:"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: [
        "'self'", 
        "'unsafe-inline'", 
        "https://fonts.googleapis.com", 
        "https://cdnjs.cloudflare.com"
      ],
      fontSrc: [
        "'self'", 
        "https://fonts.gstatic.com", 
        "https://cdnjs.cloudflare.com"
      ],
    },
  })
);



app.use(express.static(publicPath));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.set("view engine", "ejs");

// MongoDB Configuration
const dbName = "node-project";
const collectionName = "todo";
const mongoUrl = process.env.MONGO_URI;
const client = new MongoClient(mongoUrl);
let db;

async function initDatabase() {
  try {
    await client.connect();
    db = client.db(dbName);
    console.log("Connected to MongoDB");
  } catch (error) {
    console.error("Failed to connect to MongoDB:", error);
    process.exit(1);
  }
}

// Single Page Route (List + Add Form)
app.get("/", async (req, res) => {
  try {
    const collection = db.collection(collectionName);
    const result = await collection.find().toArray();
    res.render("index", { result });
  } catch (error) {
    console.error("FETCH ERROR:", error);
    res.status(500).send("Error loading tasks.");
  }
});

// Add Task Logic
app.post("/add", async (req, res) => {
  try {
    const collection = db.collection(collectionName);
    await collection.insertOne({
      title: req.body.title,
      description: req.body.description,
      createdAt: new Date(),
    });
    res.redirect("/");
  } catch (error) {
    console.error("ADD TASK ERROR:", error);
    res.status(500).send("Error adding task");
  }
});

// Update Task Logic
app.post("/update/:id", async (req, res) => {
  try {
    const collection = db.collection(collectionName);
    const filter = { _id: new ObjectId(req.params.id) };
    const updatedData = {
      $set: {
        title: req.body.title,
        description: req.body.description,
      },
    };
    await collection.updateOne(filter, updatedData);
    res.redirect("/");
  } catch (error) {
    console.error("UPDATE ERROR:", error);
    res.status(500).send("Error updating task");
  }
});

// Delete Single Task
app.get("/delete/:id", async (req, res) => {
  try {
    const collection = db.collection(collectionName);
    await collection.deleteOne({ _id: new ObjectId(req.params.id) });
    res.redirect("/");
  } catch (error) {
    console.error("DELETE ERROR:", error);
    res.status(500).send("Error deleting task");
  }
});

// Multi-Delete Tasks
app.post("/multi-delete", async (req, res) => {
  try {
    let tasksToDelete = req.body.selectedTask;
    if (!tasksToDelete) return res.redirect("/");
    if (!Array.isArray(tasksToDelete)) tasksToDelete = [tasksToDelete];

    const objectIds = tasksToDelete.map((id) => new ObjectId(id));
    const collection = db.collection(collectionName);
    await collection.deleteMany({ _id: { $in: objectIds } });

    res.redirect("/");
  } catch (error) {
    console.error("MULTI-DELETE ERROR:", error);
    res.status(500).send("Error deleting selected tasks.");
  }
});

const PORT = process.env.PORT || 3200;
initDatabase().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
});