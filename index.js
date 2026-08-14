import 'dotenv/config';import dns from "dns";
// Force Node.js to use Google/Cloudflare DNS to resolve SRV records
dns.setServers(["8.8.8.8", "1.1.1.1"]);
import express from "express";
import path from "path";
import helmet from "helmet";
import { MongoClient, ObjectId } from "mongodb";


console.log("Hello World ")


const app = express();
const publicPath = path.resolve("public");

app.use(
  helmet.contentSecurityPolicy({
    directives: {
      defaultSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "blob:"],
      connectSrc: ["'self'", "http://localhost:3200", "ws://localhost:3200"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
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
// Home page
app.get("/", async (req, res) => {
  try {
    const collection = db.collection(collectionName);
    const result = await collection.find().toArray();
    res.render("list", { result });
  } catch (error) {
    console.error("FETCH ERROR:", error);
    res.status(500).send("Error loading tasks.");
  }
});
// Add page
app.get("/add", (req, res) => {
  res.render("add");
});
// Add task logic
app.post("/add", async (req, res) => {
  try {
    const collection = db.collection(collectionName);
    await collection.insertOne({
      title: req.body.title,
      description: req.body.description,
    });
    res.redirect("/");
  } catch (error) {
    console.error("ADD TASK ERROR:", error);
    res.status(500).send(`
      <h1>Error adding task</h1>
      <pre>${error.message}</pre>
      <a href="/add">Go Back</a>
    `);
  }
});
// Load edit form for a specific todo
app.get("/update/:id", async (req, res) => {
  try {
    const collection = db.collection(collectionName);
    const task = await collection.findOne({ _id: new ObjectId(req.params.id) });
    if (task) {
      // Render the update page and pass the found task data
      res.render("update", { task });
    } else {
      res.status(404).send("Task not found");
    }
  } catch (error) {
    console.error("UPDATE FETCH ERROR:", error);
    res.status(500).send("Invalid Task ID");
  }
});
// Save updated todo logic
app.post("/update/:id", async (req, res) => {
     const collection = db.collection(collectionName);
    const filter = { _id: new ObjectId(req.params.id) };
    const updateddata = {
      $set: {
        title: req.body.title,
        description: req.body.description,
      },
    };
   const result = await collection.updateOne(
filter,
updateddata 
    );
  if (result) {
    res.redirect("/");
  } else {
    res.send("some error");
  }
});
// Delete task
app.get("/delete/:id", async (req, res) => {
  try {
    const collection = db.collection(collectionName);
    const result = await collection.deleteOne({ _id: new ObjectId(req.params.id) });
    if (result.deletedCount === 1) {
      res.redirect("/");
    } else {
      res.status(404).send("Task not found to delete");
    }
  } catch (error) {
    console.error("DELETE ERROR:", error);
    res.status(500).send("Error deleting task");
  }
});
app.post("/multi-delete", async (req, res) => {
  try {
    let tasksToDelete = req.body.selectedTask;
      console.log("Received data for multi-delete:", tasksToDelete);
    // 1. If no checkboxes were selected, redirect back immediately
    if (!tasksToDelete) {
      return res.redirect("/");
    }
    // 2. If 1 item is selected, Express gives a string -> wrap it in an array
    if (!Array.isArray(tasksToDelete)) {
      tasksToDelete = [tasksToDelete];
    }
    // 3. Convert string IDs into MongoDB ObjectIds
    const objectIds = tasksToDelete.map((id) => new ObjectId(id));
    // 4. Perform batch deletion
    const collection = db.collection(collectionName);
    await collection.deleteMany({ _id: { $in: objectIds } });
    
    res.redirect("/");
  } catch (error) {
    console.error("MULTI-DELETE ERROR:", error);
    res.status(500).send("Error deleting selected tasks.");
  }
});
// Start server after connecting to database
const PORT = process.env.PORT || 3200;
initDatabase().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
});