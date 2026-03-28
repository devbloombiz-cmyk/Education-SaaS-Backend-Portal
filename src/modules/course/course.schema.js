import mongoose from 'mongoose';

const courseSchema = new mongoose.Schema(
  {
    // Basic Information
    title: {
      type: String,
      required: [true, 'Course title is required'],
      trim: true,
      minlength: [5, 'Title must be at least 5 characters'],
      maxlength: [200, 'Title cannot exceed 200 characters'],
      index: true,
    },

    description: {
      type: String,
      required: [true, 'Course description is required'],
      minlength: [20, 'Description must be at least 20 characters'],
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },

    slug: {
      type: String,
      unique: true,
      lowercase: true,
      sparse: true,
      index: true,
    },

    // Course Content
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required'],
      index: true,
    },

    thumbnail: {
      type: String,
      default: null,
    },

    // Pricing & Payment
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
      default: 0,
    },

    currency: {
      type: String,
      default: 'INR',
      enum: ['INR', 'USD', 'EUR'],
    },

    // Video Content Details
    totalVideos: {
      type: Number,
      default: 0,
      index: true,
    },

    demoVideosCount: {
      type: Number,
      default: 0,
    },

    videoDuration: {
      type: Number, // in seconds
      default: 0,
    },

    // Enrollment Information
    enrolledStudents: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],

    totalEnrollments: {
      type: Number,
      default: 0,
      index: true,
    },

    // Completion Tracking
    completionThreshold: {
      type: Number,
      default: 95, // Percentage (95%)
      min: 0,
      max: 100,
    },

    // Course Status
    isPublished: {
      type: Boolean,
      default: false,
      index: true,
    },

    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },

    // Admin/Instructor
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    // SEO & Metadata
    tags: [String],

    level: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced'],
      default: 'beginner',
    },

    requirements: [String],

    learningOutcomes: [String],

    // Rating & Reviews (Foundation)
    averageRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },

    totalRatings: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    indexes: [
      { title: 1, isPublished: 1 },
      { categoryId: 1, isPublished: 1 },
      { createdBy: 1, isPublished: 1 },
      { totalEnrollments: -1 },
      { createdAt: -1 },
    ],
  }
);

// Generate slug from title before saving
courseSchema.pre('save', function (next) {
  if (this.isModified('title')) {
    this.slug = this.title
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-');
  }
  next();
});

const Course = mongoose.model('Course', courseSchema);

export default Course;
