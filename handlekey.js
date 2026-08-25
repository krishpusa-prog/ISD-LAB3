const songs = ["Queen", "Redbone", "Sample", "Dhurandhar"];

let selected = 1;
showSongs(1);

process.stdin.setEncoding("utf-8");
process.stdin.setRawMode(true);

process.stdin.on("data", (input) => {
  if (input === "q") {
    process.stdin.setRawMode(false);
    process.exit(0);
  }

  // Up Arrow
  if(input[2]=='A'){
    if(selected===0)return;
    selected-=1
    //Move cursor up
    process.stdout.write(`\x1B[${songs.length}A`)
    process.stdout.write('\x1B[2K')
    showSongs(selected)
    
    
  }

  // Down Arrow
  if(input[2]=='B'){
    if(selected===songs.length+1)return;
    selected+=1
     process.stdout.write(`\x1B[${songs.length}A`)
    process.stdout.write('\x1B[2K')
    showSongs(selected)
    
  }
});

function showSongs(current) {
    //clear line
    process.stdout.write('\x1B[2K')
  for (let i = 0; i < songs.length; i++) {
    if(current==i+1){
        console.log(`->${i + 1}: ${songs[i]}`);
    }else{
        console.log(`${i + 1}: ${songs[i]}`)
    }
      
  }
}