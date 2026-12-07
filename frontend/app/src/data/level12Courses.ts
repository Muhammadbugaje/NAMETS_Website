// Level 1 & 2 course catalogue (from the EE Hub handbook data) used to
// prefill the GPA/CGPA calculator with course name, code and credit units.
export interface LevelCourse {
  code: string
  title: string
  units: number
  level: number
  semester: number
}

export const LEVEL_12_COURSES: LevelCourse[] = [
  {
    "code": "CHEM101",
    "title": "Introductory General Chemistry",
    "units": 2,
    "level": 100,
    "semester": 1
  },
  {
    "code": "CHEM121",
    "title": "Inorganic Chemistry",
    "units": 2,
    "level": 100,
    "semester": 1
  },
  {
    "code": "CHEM161",
    "title": "Chemistry Practical 1",
    "units": 1,
    "level": 100,
    "semester": 1
  },
  {
    "code": "GENS101",
    "title": "Nationalism",
    "units": 1,
    "level": 100,
    "semester": 1
  },
  {
    "code": "GENS103",
    "title": "English and Communication Skills",
    "units": 2,
    "level": 100,
    "semester": 1
  },
  {
    "code": "MATH101",
    "title": "Elementary Set Theory",
    "units": 2,
    "level": 100,
    "semester": 1
  },
  {
    "code": "MATH103",
    "title": "Trigonometry and Co-ordinate Geometry",
    "units": 2,
    "level": 100,
    "semester": 1
  },
  {
    "code": "MATH105",
    "title": "Differential and Integral Calculus",
    "units": 2,
    "level": 100,
    "semester": 1
  },
  {
    "code": "PHYS111",
    "title": "Mechanics",
    "units": 2,
    "level": 100,
    "semester": 1
  },
  {
    "code": "PHYS131",
    "title": "Heat and Properties of Matter",
    "units": 2,
    "level": 100,
    "semester": 1
  },
  {
    "code": "PHYS161",
    "title": "Physics Practical 1",
    "units": 1,
    "level": 100,
    "semester": 1
  },
  {
    "code": "CHEM112",
    "title": "Introductory Physical Chemistry",
    "units": 2,
    "level": 100,
    "semester": 2
  },
  {
    "code": "CHEM162",
    "title": "Chemistry Practical II",
    "units": 1,
    "level": 100,
    "semester": 2
  },
  {
    "code": "COSC101",
    "title": "Programming in Basic",
    "units": 2,
    "level": 100,
    "semester": 2
  },
  {
    "code": "ENGG102",
    "title": "Introduction to Engineering",
    "units": 1,
    "level": 100,
    "semester": 2
  },
  {
    "code": "GENS102",
    "title": "Environmental Health",
    "units": 1,
    "level": 100,
    "semester": 2
  },
  {
    "code": "GENS104",
    "title": "History and Philosophy of Science",
    "units": 1,
    "level": 100,
    "semester": 2
  },
  {
    "code": "MATH102",
    "title": "Algebra",
    "units": 2,
    "level": 100,
    "semester": 2
  },
  {
    "code": "MATH104",
    "title": "Conic Sections and Applications of Calculus",
    "units": 2,
    "level": 100,
    "semester": 2
  },
  {
    "code": "MATH106",
    "title": "Vectors",
    "units": 2,
    "level": 100,
    "semester": 2
  },
  {
    "code": "PHYS122",
    "title": "Electricity, Magnetism and Modern Physics",
    "units": 2,
    "level": 100,
    "semester": 2
  },
  {
    "code": "PHYS124",
    "title": "Geometrical and Wave Optics",
    "units": 1,
    "level": 100,
    "semester": 2
  },
  {
    "code": "PHYS162",
    "title": "Physics Practical II",
    "units": 1,
    "level": 100,
    "semester": 2
  },
  {
    "code": "STAT102",
    "title": "Introductory Statistics",
    "units": 2,
    "level": 100,
    "semester": 2
  },
  {
    "code": "ENGG201",
    "title": "Engineering Graphics",
    "units": 2,
    "level": 200,
    "semester": 1
  },
  {
    "code": "ENGG203",
    "title": "Analysis of Structures I",
    "units": 2,
    "level": 200,
    "semester": 1
  },
  {
    "code": "ENGG205",
    "title": "Electric Field and Circuit Theory",
    "units": 2,
    "level": 200,
    "semester": 1
  },
  {
    "code": "ENGG207",
    "title": "Electric Power, Machine and Installation",
    "units": 2,
    "level": 200,
    "semester": 1
  },
  {
    "code": "ENGG209",
    "title": "Fundamental of Materials Science",
    "units": 2,
    "level": 200,
    "semester": 1
  },
  {
    "code": "ENGG211",
    "title": "Fluid Mechanics I",
    "units": 2,
    "level": 200,
    "semester": 1
  },
  {
    "code": "MATH241",
    "title": "Calculus I",
    "units": 3,
    "level": 200,
    "semester": 1
  },
  {
    "code": "MATH243",
    "title": "Algebra I",
    "units": 2,
    "level": 200,
    "semester": 1
  },
  {
    "code": "ENGG202",
    "title": "Engineering Drawing",
    "units": 3,
    "level": 200,
    "semester": 2
  },
  {
    "code": "ENGG204",
    "title": "Strength of Materials I",
    "units": 2,
    "level": 200,
    "semester": 2
  },
  {
    "code": "ENGG206",
    "title": "Fundamental of Dynamics",
    "units": 2,
    "level": 200,
    "semester": 2
  },
  {
    "code": "ENGG208",
    "title": "Basic Thermodynamics",
    "units": 2,
    "level": 200,
    "semester": 2
  },
  {
    "code": "ENGG210",
    "title": "Introduction to Management",
    "units": 1,
    "level": 200,
    "semester": 2
  },
  {
    "code": "ENGG212",
    "title": "Electronics, Measurement and Transducers",
    "units": 2,
    "level": 200,
    "semester": 2
  },
  {
    "code": "ENGG298",
    "title": "Student Work Experience Programme (SWEP)",
    "units": 0,
    "level": 200,
    "semester": 2
  },
  {
    "code": "GENS202",
    "title": "Entrepreneurship and Innovation",
    "units": 2,
    "level": 200,
    "semester": 2
  },
  {
    "code": "MATH242",
    "title": "Calculus II",
    "units": 2,
    "level": 200,
    "semester": 2
  },
  {
    "code": "MATH244",
    "title": "Algebra II",
    "units": 3,
    "level": 200,
    "semester": 2
  }
]
