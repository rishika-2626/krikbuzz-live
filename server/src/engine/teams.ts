export interface Team {
  name: string;
  shortName: string;
  players: readonly string[];
  bowlers: readonly string[];
}

export const TEAM_A: Team = {
  name: "Mumbai Mavericks",
  shortName: "MM",
  players: [
    "Arjun Sharma",
    "Rohan Mehta",
    "Vikram Rao",
    "Aditya Singh",
    "Karan Patel",
    "Rahul Verma",
    "Dev Malhotra",
    "Aman Joshi",
    "Kabir Shah",
    "Yash Kumar",
    "Neel Desai",
  ],
  bowlers: [
    "Dev Malhotra",
    "Aman Joshi",
    "Kabir Shah",
    "Yash Kumar",
    "Neel Desai",
  ],
};

export const TEAM_B: Team = {
  name: "Chennai Titans",
  shortName: "CT",
  players: [
    "Surya Krishnan",
    "Varun Iyer",
    "Akash Reddy",
    "Nikhil Menon",
    "Sai Prasad",
    "Karthik Nair",
    "Ravi Kumar",
    "Vijay Anand",
    "Harish Babu",
    "Manoj Das",
    "Pranav Raj",
  ],
  bowlers: [
    "Ravi Kumar",
    "Vijay Anand",
    "Harish Babu",
    "Manoj Das",
    "Pranav Raj",
  ],
};