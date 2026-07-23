const express = require("express");
const app = express();
const dotenv = require("dotenv");
const mongoose = require("mongoose");
const cors = require("cors");

// Load environment variables
dotenv.config();

// Import Cloudinary config
const { upload } = require("./config/cloudinary");

// Import Product Model
const Product = require("./models/Products");

//import proejcts
const Projects = require("./models/Projects")
// Connect to Database
const connect = require("./config/db");
connect();

// ===== MIDDLEWARE =====
app.use(cors({
  origin: [
    "http://localhost:3000",
    "http://localhost:3002",
    "https://moonlit-horse-f88d7d.netlify.app",
    "https://symphonious-hotteok-04580a.netlify.app"
  ],
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ===== ===================================== =====
// =====          PRODUCT ROUTES              =====
// ===== ===================================== =====

// ===== 1. CREATE PRODUCT WITH IMAGE UPLOAD =====
app.post("/addproducts", upload.single('image'), async (req, res) => {
  try {
    const { name, price, category, description } = req.body;

    // Validation
    if (!name || !price || !category || !description) {
      return res.status(400).json({
        success: false,
        message: "All fields are required: name, price, category, description",
      });
    }

    // Check if image is uploaded
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Image is required",
      });
    }

    // Create new product with Cloudinary URL
    const product = new Product({
      name,
      price: Number(price),
      category,
      image: req.file.path, // Cloudinary URL
      imagePublicId: req.file.filename, // Cloudinary public ID
      description,
    });

    // Save to database
    await product.save();

    res.status(201).json({
      success: true,
      message: "Product added successfully",
      data: product,
    });
  } catch (error) {
    console.error("Error adding product:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
});

// ===== 2. GET ALL PRODUCTS =====
app.get("/allproducts", async (req, res) => {
  try {
    const { category, minPrice, maxPrice, limit = 10, page = 1 } = req.query;

    let filter = {};

    if (category) {
      filter.category = category;
    }

    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = Number(minPrice);
      if (maxPrice) filter.price.$lte = Number(maxPrice);
    }

    const skip = (page - 1) * limit;

    const products = await Product.find(filter)
      .sort({ createdAt: -1 })
      .limit(Number(limit))
      .skip(skip);

    const total = await Product.countDocuments(filter);

    res.status(200).json({
      success: true,
      message: "Products fetched successfully",
      data: products,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching products:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
});

// ===== 3. GET SINGLE PRODUCT BY ID =====
app.get("/products/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    const product = await Product.findById(id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Product fetched successfully",
      data: product,
    });
  } catch (error) {
    console.error("Error fetching product:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
});

// ===== 4. UPDATE PRODUCT =====
app.put("/products/:id", upload.single('image'), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, price, category, description, stock, discount, isActive } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    // Find existing product
    const existingProduct = await Product.findById(id);
    if (!existingProduct) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    // Prepare update data
    const updateData = {
      name,
      price: Number(price),
      category,
      description,
      stock,
      discount,
      isActive,
      updatedAt: Date.now(),
    };

    // If new image uploaded, update image
    if (req.file) {
      updateData.image = req.file.path;
      updateData.imagePublicId = req.file.filename;
      
      // Optional: Delete old image from Cloudinary
      // const { cloudinary } = require("./config/cloudinary");
      // if (existingProduct.imagePublicId) {
      //   await cloudinary.uploader.destroy(existingProduct.imagePublicId);
      // }
    }

    const product = await Product.findByIdAndUpdate(
      id,
      updateData,
      {
        new: true,
        runValidators: true,
      }
    );

    res.status(200).json({
      success: true,
      message: "Product updated successfully",
      data: product,
    });
  } catch (error) {
    console.error("Error updating product:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
});

// ===== 5. DELETE PRODUCT =====
app.delete("/products/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    // Find product first
    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    // Delete image from Cloudinary
    if (product.imagePublicId) {
      const { cloudinary } = require("./config/cloudinary");
      await cloudinary.uploader.destroy(product.imagePublicId);
    }

    // Delete product from database
    await Product.findByIdAndDelete(id);

    res.status(200).json({
      success: true,
      message: "Product deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting product:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
});

// ===== 6. SEARCH PRODUCTS =====
app.get("/search/products", async (req, res) => {
  try {
    const { q } = req.query;

    if (!q) {
      return res.status(400).json({
        success: false,
        message: "Search query is required",
      });
    }

    const products = await Product.find({
      $or: [
        { name: { $regex: q, $options: "i" } },
        { description: { $regex: q, $options: "i" } },
        { category: { $regex: q, $options: "i" } },
      ],
    }).limit(20);

    res.status(200).json({
      success: true,
      message: "Search results",
      data: products,
    });
  } catch (error) {
    console.error("Error searching products:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
});

// ===== 7. GET PRODUCTS BY CATEGORY =====
app.get("/products/category/:category", async (req, res) => {
  try {
    const { category } = req.params;
    const { limit = 10 } = req.query;

    const products = await Product.find({ category })
      .sort({ createdAt: -1 })
      .limit(Number(limit));

    res.status(200).json({
      success: true,
      message: `Products in category: ${category}`,
      data: products,
    });
  } catch (error) {
    console.error("Error fetching by category:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
});

// ===== TEST ROUTE =====

//add Project
app.post("/addprojects" , upload.single('image') , async(req,res)=>{
 try{
   const {name , projectPrice ,details } = req.body;
  if(!name || !projectPrice || !details){
    return ({
      success:false,
      message:"Please fill all requiremants"
    })
  }
  
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Image is required"
      });
    }
  const projects = await Projects.create({
    name ,
    projectPrice,
    details,
    image:req.file.path,
    imagepublic:req.file.filename,
  })
  res.status(201).json({

    success:true,
    message:"Project added succefully",
    data:projects
  })
  
 }catch(error){
  res.json(500).send({
    success:false,
    message:error.message
  })
 }
})
//fetch projects
app.get("/allprojects",async(req,res)=>{
  try{
    const projects = await Projects.find().sort({ createdAt: -1 });
    res.status(200).json({
      success:true,
      data:projects
    })
  }catch(error){

  }
})
app.delete("/allprojects/:id",async(req,res)=>{
  try{
    const {id} = req.params;
     if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID"
      });
    }
    const deleteProejct = await Projects.findByIdAndDelete(Id);
    if (!deletedProject) {
      return res.status(404).json({
        success: false,
        message: "Project not found"
      });
    }

    res.status(200).json({
      success:true,
      message:"Deleted Succfullyy",
       data: deletedProject
    })
  }catch(error){
    res.status(500).json({
      success:false,
      messgae:error.message
    })
  }
})



app.get("/", (req, res) => {
  res.send("🚀 SolarPulse API is running with Cloudinary!");
});

// ===== 404 HANDLER =====
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found`,
  });
});
// ===== START SERVER =====
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`🚀 Server is running on port ${PORT}`);
  console.log(`📡 API URL: http://localhost:${PORT}`);
});