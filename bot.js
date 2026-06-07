import axios from 'axios';
import * as cheerio from 'cheerio';
import fs from 'fs/promises';

/*basic instructions for cheerio and html/css selection:
Direct tag selection -> '': $('h3') or $('h3 a' for nested ones).

class -> dot before class name: $('.price_color').

ID -> hash before ID name: $('#main_title').
*/

//telegram bot notification info
const TELEGRAM_BOT_TOKEN = 'your_telegram_bot_token_here';
const TELEGRAM_CHAT_ID = 'your telegram chat_id_here';


//url and interval variables
const url = 'books.toscrape.com';
const scrapeInterval = 60 * 60 * 1000; 

async function scrapeData() {

    try{
        console.log('Starting bot for data scrapping. Scrapped web: ' + url);

        const response = await axios.get('http://' + url);
        const html = response.data;

        const $ = cheerio.load(html);
        
        const bookCollection = [];
        const bargainCollection = [];

        const pageTitle = $('title').text();
        console.log('Connection successful. Page title: ' + pageTitle);

        $('.product_pod').each((index, element) => {
            const bookTitle = $(element).find('h3 a').attr('title');
            const bookPrice = $(element).find('.price_color').text();

            const numericPrice = parseFloat(bookPrice.replace('£', ''));


            const bookObject = {
                id: index + 1,
                title: bookTitle,
                price: numericPrice,
                currency: '£',
                scrapedTime: new Date().toISOString()
            }
            bookCollection.push(bookObject);

            if (numericPrice < 20) {
                bargainCollection.push(bookObject);
            }
         
        });

        const jsonData = JSON.stringify(bookCollection, null, 2);

        if (bargainCollection.length > 0) {
            console.log('{bargainCollection.length} bargains found. Updating list');
            console.log('Checking previous data');

            let bargainsLog = "";
            try {
                bargainsLog = await fs.readFile('bargains_log.txt', 'utf-8');
            } catch (fileError) {
                console.log('No previous bargains log file found. A new one will be created.');
            }

            let bargainsReport = `--- Bargain report --- (${new Date().toLocaleDateString()}) ---\n\n`;
            if(bargainsLog === "") {
                bargainsLog += `---Bargains log --- Last update:(${new Date().toLocaleDateString()})---\n`;
            }

            let newAdditionToLog = "";
            bargainCollection.forEach(book => {

                if (!bargainsLog.includes(book.title)) {
                    newAdditionToLog += `Title: ${book.title}\nPrice: ${book.price} ${book.currency}\n ${book.scrapedTime}\n\n`;
                }
                
                bargainsReport += `Title: ${book.title}\nPrice: ${book.price} ${book.currency}\n ${book.scrapedTime}\n\n`;

                
            });

            let telegramAlert = `New bargain found! \n\n`;
            telegramAlert += bargainsReport;
            await sendTelegramAlert(telegramAlert);

            const UpdatedLog = bargainsLog + newAdditionToLog;
            await fs.writeFile('bargains.txt', bargainsReport, 'utf-8');
            await fs.writeFile('bargains_log.txt', UpdatedLog, 'utf-8');

        } else{
            console.log('No bargains found.');
        }

        console.log('Data scrapped successfully. Saving to file books.json. Wait');
        await fs.writeFile('books.json', jsonData, 'utf-8');

        console.log('Data saved successfully to books.json.');
    }
    catch (error) {
        console.error('Error occurred while scraping data: ' + error.message);
    }
}

async function sendTelegramAlert(message) {

    try{
        const telegramApiUrl = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;

        await axios.post(telegramApiUrl, {
            chat_id: TELEGRAM_CHAT_ID,
            text: message,
            parse_mode: 'Markdown'

        });

        console.log('Telegram alert sent successfully.');
    } catch (error) {
        console.error('Error occurred while sending Telegram alert: ' + error.response?.data || error.message);
    }
}


scrapeData();
/*
console.log('Initializing bot. Execution interval: ' + scrapeInterval / (60 * 1000) + ' minutes.');
scrapeData();
setInterval(scrapeData, scrapeInterval);
*/

//crontab (for linux/mac):
// 0 * * * * /usr/bin/node /path/to/bot.js

//with windows, task scheduler can be used to run the bot. 

