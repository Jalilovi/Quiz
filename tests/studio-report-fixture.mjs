import {id} from './host-fixture.mjs';
export const reportRoom=id(80),player1=id(81),player2=id(82);
export const reportFixture={version:1,phase:'finished',title:'Synthetic science quiz',scoreVersion:3,totalQuestions:2,playerOffset:0,
 summary:{participants:2,correct:2,wrong:1,blank:1,averageScore:810,measuredCorrect:1,averageCorrectMs:2500},
 players:[{id:player1,name:'Same name',score:1620,rank:1,correct:2,wrong:0,blank:0,measured:1,averageCorrectMs:2500},
 {id:player2,name:'Same name',score:0,rank:2,correct:0,wrong:1,blank:1,measured:0,averageCorrectMs:null}],
 questions:[{position:1,text:'How much is 2+2?',options:['4','8','5','9'],correctChoice:0,correct:1,wrong:1,blank:0,measured:1,averageCorrectMs:2500,choices:[1,1,0,0]},
 {position:2,text:'Select the second option',options:['A','B','C','D'],correctChoice:1,correct:1,wrong:0,blank:1,measured:0,averageCorrectMs:null,choices:[0,1,0,0]}],detail:null};
export const detailFixture={id:player1,name:'Same name',answers:[{position:1,status:'correct',choice:0,points:900,correctMs:2500},{position:2,status:'correct',choice:1,points:720,correctMs:null}]};
