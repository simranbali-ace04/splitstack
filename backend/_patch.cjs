const fs=require('fs');
const p='backend/controllers/expense.controller.js';
let c=fs.readFileSync(p,'utf8');
const s1=c.indexOf('async function handleDeleteExpense');
const s2=c.indexOf('async function handleModifyExpense');
const s3=c.indexOf('async function handleUpdateExpense');
const s4=c.indexOf('async function handleCreateExpense');
if([s1,s2,s3,s4].some(x=>x<0)) throw new Error('markers');
const del = "async function handleDeleteExpense(req, res) {\n" +
"  try {\n" +
"    const expense = req.expense || await Expense.findOne({ _id: req.params.id, group: req.group._id });\n" +
"    if (!expense) {\n" +
"      return res.status(404).json({ message: \"Expense not found\" });\n" +
"    }\n" +
"\n" +
"    await Expense.deleteOne({ _id: expense._id });\n" +
"    return res.status(200).json({\n" +
"      message: \"Expense deleted successfully\",\n" +
"    });\n" +
"  } catch (error) {\n" +
"    return sendServerError(res, \"Error deleting expense\", error);\n" +
"  }\n" +
"}\n\n";

const mod = c.slice(s2, s3);
const oldBlock = "    const expense = await Expense.findOne({\n      _id: id,\n      group: req.group._id,\n    });\n\n    if (!expense) {\n      return res.status(404).json({\n        message: \"Expense not found\",\n      });\n    }\n\n    if (!canManageExpense(expense, req.group, req.user.id)) {\n      return res.status(403).json({\n        message: \"You are not authorized to update this expense\",\n      });\n    }";
const newBlock = "    const expense = req.expense || await Expense.findOne({\n      _id: id,\n      group: req.group._id,\n    });\n\n    if (!expense) {\n      return res.status(404).json({\n        message: \"Expense not found\",\n      });\n    }";
const mod2 = mod.replace(oldBlock, newBlock);
const put = c.slice(s3, s4);
const put2 = put.replace(oldBlock, newBlock);
if(mod2===mod) throw new Error('mod not replaced');
if(put2===put) throw new Error('put not replaced');
c = c.slice(0,s1) + del + mod2 + put2 + c.slice(s4);
fs.writeFileSync(p,c);
console.log('ok');
